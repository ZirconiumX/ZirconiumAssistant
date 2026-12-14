import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  type ConnectionState,
  type MessageUpsertType,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys'
import qrcode from 'qrcode-terminal'
import type { Clock } from '../core/clock.js'
import { BoundedSet } from '../core/collections.js'
import { stripDeviceSuffix, isGroupJid } from '../core/jid.js'
import type { Logger } from '../core/logger.js'
import { silentLogger } from '../core/logger.js'
import { chunkText } from '../core/text.js'
import { loadAuthState } from './auth.js'
import { normalizeMessage } from './normalizer.js'
import type { GroupInfo, InternalMessage, WhatsAppGateway } from './types.js'

const MAX_RECONNECT_DELAY_MS = 30_000

export interface BaileysGatewayOptions {
  authDir: string
  logger: Logger
  clock: Clock
  /** How to link the device: QR (default) or an 8-digit pairing code. */
  authMethod?: 'qr' | 'pairing'
  /** Phone number (digits, country code included) used for pairing code auth. */
  phoneNumber?: string
  /** Called when the connection is open (and again after each reconnect). */
  onReady?: () => void
  /** Called when the session is logged out and manual intervention is required. */
  onFatal?: (error: Error) => void
}

function disconnectStatusCode(error: Error | undefined): number | undefined {
  return (error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode
}

/**
 * WhatsAppGateway implementation backed by Baileys. Owns the socket
 * lifecycle, reconnects with exponential backoff and normalizes messages.
 */
export class BaileysGateway implements WhatsAppGateway {
  private socket: WASocket | null = null
  private readonly handlers = new Set<(message: InternalMessage) => void>()
  private readonly sentIds = new BoundedSet<string>(1000)
  private stopped = false
  private reconnectAttempt = 0
  private reconnectTimer: NodeJS.Timeout | null = null
  private pairingRequested = false

  constructor(private readonly options: BaileysGatewayOptions) {}

  onMessage(handler: (message: InternalMessage) => void): void {
    this.handlers.add(handler)
  }

  async connect(): Promise<void> {
    this.stopped = false
    await this.openSocket()
  }

  async disconnect(): Promise<void> {
    this.stopped = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.ev.removeAllListeners('connection.update')
      socket.ev.removeAllListeners('messages.upsert')
      await socket.end(undefined).catch(() => {})
    }
  }

  /** Closes the current socket and opens a fresh one (owner /reload). */
  async reconnect(): Promise<void> {
    this.stopped = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.ev.removeAllListeners('connection.update')
      socket.ev.removeAllListeners('messages.upsert')
      await socket.end(undefined).catch(() => {})
    }
    this.stopped = false
    this.reconnectAttempt = 0
    await this.openSocket()
  }

  async sendText(jid: string, text: string): Promise<void> {
    const socket = this.requireSocket()
    for (const chunk of chunkText(text)) {
      const sent = await socket.sendMessage(jid, { text: chunk })
      const id = sent?.key.id
      if (id) this.sentIds.add(id)
    }
  }

  async sendTyping(jid: string): Promise<void> {
    await this.requireSocket().sendPresenceUpdate('composing', jid)
  }

  getBotJids(): string[] {
    const user = this.socket?.user
    if (!user) return []
    const jids = new Set<string>()
    for (const candidate of [user.id, user.lid, user.phoneNumber]) {
      if (candidate) jids.add(stripDeviceSuffix(candidate))
    }
    return [...jids]
  }

  async getGroupInfo(jid: string): Promise<GroupInfo | undefined> {
    if (!isGroupJid(jid)) return undefined
    try {
      const metadata = await this.requireSocket().groupMetadata(jid)
      return {
        subject: metadata.subject,
        description: metadata.desc ?? null,
        participants: metadata.participants.length,
      }
    } catch (error) {
      this.options.logger.warn({ err: error, jid }, 'failed to fetch group metadata')
      return undefined
    }
  }

  private requireSocket(): WASocket {
    if (!this.socket) throw new Error('WhatsApp socket is not connected.')
    return this.socket
  }

  private async openSocket(): Promise<void> {
    const { state, saveCreds } = await loadAuthState(this.options.authDir)
    const { version } = await fetchLatestBaileysVersion()
    const baileysLogger = silentLogger()
    this.pairingRequested = false

    const socket = makeWASocket({
      version,
      logger: baileysLogger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      // Official WhatsApp Web identity. Custom app names can be refused
      // during pairing-code authentication (Baileys #3129).
      browser: Browsers.macOS('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      emitOwnEvents: false,
    })

    this.socket = socket
    socket.ev.on('creds.update', saveCreds)
    socket.ev.on('connection.update', (update) => this.handleConnectionUpdate(update))
    socket.ev.on('messages.upsert', ({ messages, type }) => this.handleUpsert(messages, type))
  }

  private handleUpsert(messages: WAMessage[], type: MessageUpsertType): void {
    if (type !== 'notify') return
    for (const raw of messages) {
      // Ignore our own outgoing messages to avoid reply loops.
      if (raw.key.fromMe && raw.key.id && this.sentIds.has(raw.key.id)) continue
      const message = normalizeMessage(raw, this.options.clock)
      if (!message) continue
      for (const handler of this.handlers) handler(message)
    }
  }

  private handleConnectionUpdate(update: Partial<ConnectionState>): void {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      if ((this.options.authMethod ?? 'qr') === 'pairing') {
        void this.requestPairingCode()
      } else {
        qrcode.generate(qr, { small: true }, (code) => {
          this.options.logger.info(`Scan this QR code with WhatsApp (Linked devices):\n${code}`)
        })
      }
    }

    if (connection === 'open') {
      this.reconnectAttempt = 0
      this.options.logger.info('WhatsApp connection established')
      this.options.onReady?.()
      return
    }

    if (connection !== 'close') return

    const statusCode = disconnectStatusCode(lastDisconnect?.error)
    this.socket = null

    if (this.stopped) return

    if (statusCode === DisconnectReason.loggedOut) {
      const error = new Error(
        'WhatsApp session logged out. Delete the auth directory and restart to scan a new QR code.',
      )
      this.options.logger.error(error.message)
      this.options.onFatal?.(error)
      return
    }

    this.scheduleReconnect()
  }

  /** Requests an 8-digit pairing code once per socket, triggered by the first QR event. */
  private async requestPairingCode(): Promise<void> {
    const socket = this.socket
    const phoneNumber = this.options.phoneNumber
    if (!socket || !phoneNumber || this.pairingRequested) return
    if (socket.authState.creds.registered) return

    this.pairingRequested = true
    try {
      const code = await socket.requestPairingCode(phoneNumber)
      this.options.logger.info(
        `Pairing code: ${code} - enter it in WhatsApp > Linked devices > Link with phone number.`,
      )
    } catch (error) {
      this.pairingRequested = false
      this.options.logger.error({ err: error }, 'failed to request a pairing code')
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return
    const attempt = this.reconnectAttempt++
    const base = Math.min(MAX_RECONNECT_DELAY_MS, 1000 * 2 ** attempt)
    const delay = base + Math.floor(Math.random() * 500)
    this.options.logger.warn({ attempt, delay }, 'WhatsApp connection closed; reconnecting')

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.openSocket().catch((error: unknown) => {
        this.options.logger.error({ err: error }, 'failed to reopen WhatsApp socket')
        this.scheduleReconnect()
      })
    }, delay)
  }
}
