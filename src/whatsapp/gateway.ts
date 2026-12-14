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
import { stripDeviceSuffix } from '../core/jid.js'
import type { Logger } from '../core/logger.js'
import { silentLogger } from '../core/logger.js'
import { chunkText } from '../core/text.js'
import { loadAuthState } from './auth.js'
import { normalizeMessage } from './normalizer.js'
import type { InternalMessage, WhatsAppGateway } from './types.js'

const MAX_RECONNECT_DELAY_MS = 30_000

export interface BaileysGatewayOptions {
  authDir: string
  logger: Logger
  clock: Clock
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

  getBotJid(): string | undefined {
    const id = this.socket?.user?.id
    return id ? stripDeviceSuffix(id) : undefined
  }

  private requireSocket(): WASocket {
    if (!this.socket) throw new Error('WhatsApp socket is not connected.')
    return this.socket
  }

  private async openSocket(): Promise<void> {
    const { state, saveCreds } = await loadAuthState(this.options.authDir)
    const { version } = await fetchLatestBaileysVersion()
    const baileysLogger = silentLogger()

    const socket = makeWASocket({
      version,
      logger: baileysLogger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      browser: Browsers.ubuntu('ZirconiumAssistant'),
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
      qrcode.generate(qr, { small: true }, (code) => {
        this.options.logger.info(`Scan this QR code with WhatsApp (Linked devices):\n${code}`)
      })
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
