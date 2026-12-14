import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  type AnyMessageContent,
  type ConnectionState,
  type MessageUpsertType,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys'
import qrcode from 'qrcode-terminal'
import type { Clock } from '../core/clock.js'
import { BoundedMap, BoundedSet } from '../core/collections.js'
import { CommandError } from '../core/errors.js'
import { stripDeviceSuffix, isGroupJid } from '../core/jid.js'
import type { Logger } from '../core/logger.js'
import { silentLogger } from '../core/logger.js'
import { chunkText } from '../core/text.js'
import { loadAuthState } from './auth.js'
import { normalizeMessage } from './normalizer.js'
import type {
  GroupInfo,
  GroupParticipantAction,
  GroupSetting,
  InteractiveMessage,
  InternalMessage,
  MediaPayload,
  WhatsAppGateway,
} from './types.js'

const MAX_RECONNECT_DELAY_MS = 30_000
const RECENT_MESSAGE_CACHE = 200

type MessageContent = NonNullable<WAMessage['message']>

function mediaKindOf(content: MessageContent): MediaPayload['kind'] | null {
  if (content.imageMessage) return 'image'
  if (content.videoMessage) return 'video'
  if (content.audioMessage) return 'audio'
  if (content.stickerMessage) return 'sticker'
  if (content.documentMessage) return 'document'
  return null
}

function mediaMimetype(content: MessageContent, kind: MediaPayload['kind']): string | undefined {
  switch (kind) {
    case 'image':
      return content.imageMessage?.mimetype ?? undefined
    case 'video':
      return content.videoMessage?.mimetype ?? undefined
    case 'audio':
      return content.audioMessage?.mimetype ?? undefined
    case 'sticker':
      return content.stickerMessage?.mimetype ?? undefined
    case 'document':
      return content.documentMessage?.mimetype ?? undefined
  }
}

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
  private readonly recentMessages = new BoundedMap<string, WAMessage>(RECENT_MESSAGE_CACHE)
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
        participants: metadata.participants.map((participant) => {
          const id = stripDeviceSuffix(participant.id)
          const alt = [participant.phoneNumber, participant.lid]
            .filter((candidate): candidate is string => Boolean(candidate))
            .map((candidate) => stripDeviceSuffix(candidate))
            .find((candidate) => candidate !== id)
          return { id, admin: participant.admin ?? null, ...(alt ? { altId: alt } : {}) }
        }),
        announce: metadata.announce ?? false,
      }
    } catch (error) {
      this.options.logger.warn({ err: error, jid }, 'failed to fetch group metadata')
      return undefined
    }
  }

  async updateGroupParticipants(
    jid: string,
    participants: string[],
    action: GroupParticipantAction,
  ): Promise<void> {
    await this.groupAction('group member update', () =>
      this.requireSocket().groupParticipantsUpdate(jid, participants, action),
    )
  }

  async updateGroupSetting(jid: string, setting: GroupSetting): Promise<void> {
    await this.groupAction('group setting update', () =>
      this.requireSocket().groupSettingUpdate(jid, setting),
    )
  }

  async updateGroupSubject(jid: string, subject: string): Promise<void> {
    await this.groupAction('group name update', () =>
      this.requireSocket().groupUpdateSubject(jid, subject),
    )
  }

  async updateGroupDescription(jid: string, description: string): Promise<void> {
    await this.groupAction('group description update', () =>
      this.requireSocket().groupUpdateDescription(jid, description),
    )
  }

  /** Runs a group mutation, mapping WhatsApp's cryptic errors to a readable one. */
  private async groupAction<T>(action: string, operation: () => Promise<T>): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      const statusCode = (error as { output?: { statusCode?: number } }).output?.statusCode
      const reason = error instanceof Error ? error.message : String(error)
      this.options.logger.warn({ err: error, action }, 'WhatsApp group action failed')
      throw new CommandError(
        `WhatsApp refused the ${action}${statusCode ? ` (${statusCode})` : ''}: ${reason}. ` +
          "Make sure I'm a group admin and the member's current role allows this.",
        { cause: error },
      )
    }
  }

  async getGroupInviteCode(jid: string): Promise<string | undefined> {
    return this.requireSocket().groupInviteCode(jid)
  }

  async revokeGroupInviteCode(jid: string): Promise<string | undefined> {
    return this.requireSocket().groupRevokeInvite(jid)
  }

  async joinGroup(code: string): Promise<string | undefined> {
    return this.requireSocket().groupAcceptInvite(code)
  }

  async leaveGroup(jid: string): Promise<void> {
    await this.requireSocket().groupLeave(jid)
  }

  async updateBlockStatus(jid: string, action: 'block' | 'unblock'): Promise<void> {
    await this.requireSocket().updateBlockStatus(jid, action)
  }

  async downloadMedia(messageId: string): Promise<MediaPayload | undefined> {
    const raw = this.recentMessages.get(messageId)
    const content = raw?.message
    if (!raw || !content) return undefined

    const kind = mediaKindOf(content)
    if (!kind) return undefined

    const socket = this.requireSocket()
    const buffer = await socket.downloadMediaMessage(raw, 'buffer', {}, {
      logger: silentLogger(),
      reuploadRequest: socket.updateMediaMessage,
    })
    return { kind, buffer, mimetype: mediaMimetype(content, kind) }
  }

  async sendMedia(jid: string, media: MediaPayload): Promise<void> {
    const content: AnyMessageContent =
      media.kind === 'image'
        ? { image: media.buffer, caption: media.caption, mimetype: media.mimetype }
        : media.kind === 'video'
          ? { video: media.buffer, caption: media.caption, mimetype: media.mimetype }
          : media.kind === 'audio'
            ? { audio: media.buffer, mimetype: media.mimetype, ptt: media.ptt ?? false }
            : media.kind === 'sticker'
              ? { sticker: media.buffer }
              : {
                  document: media.buffer,
                  mimetype: media.mimetype ?? 'application/octet-stream',
                  fileName: media.fileName ?? 'file',
                  caption: media.caption,
                }
    const sent = await this.requireSocket().sendMessage(jid, content)
    if (sent?.key.id) this.sentIds.add(sent.key.id)
  }

  async sendPoll(jid: string, name: string, pollOptions: string[], multiSelect = false): Promise<void> {
    const sent = await this.requireSocket().sendMessage(jid, {
      poll: {
        name,
        values: pollOptions,
        selectableCount: multiSelect ? pollOptions.length : 1,
      },
    })
    if (sent?.key.id) this.sentIds.add(sent.key.id)
  }

  async sendInteractive(jid: string, message: InteractiveMessage): Promise<string | undefined> {
    if (message.buttons.length === 0 || message.buttons.length > 10) {
      throw new CommandError('Interactive messages need between 1 and 10 quick-reply buttons.')
    }
    const sent = await this.requireSocket().sendMessage(jid, {
      interactive: {
        ...(message.header ? { header: { title: message.header } } : {}),
        body: message.body,
        ...(message.footer ? { footer: message.footer } : {}),
        nativeFlow: {
          buttons: message.buttons.map((button) => ({
            type: 'quick_reply' as const,
            id: button.id,
            text: button.text,
          })),
        },
      },
    })
    const id = sent?.key.id ?? undefined
    if (id) this.sentIds.add(id)
    return id
  }

  async sendTextWithMentions(jid: string, text: string, mentions: string[]): Promise<void> {
    const sent = await this.requireSocket().sendMessage(jid, { text, mentions })
    if (sent?.key.id) this.sentIds.add(sent.key.id)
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
      // Keep recent raw messages so media commands can download their content.
      if (raw.key.id && raw.message) this.recentMessages.set(raw.key.id, raw)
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
