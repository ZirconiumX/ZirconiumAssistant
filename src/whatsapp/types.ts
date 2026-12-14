/** Normalized reply to an interactive message (button, list row or flow). */
export interface InteractiveReply {
  type: 'buttons' | 'template' | 'list' | 'native_flow'
  /** Button id, list row id or native flow id. */
  id?: string
  /** Visible text of the tapped option. */
  text?: string
  /** Native flow name, for flow replies. */
  name?: string
  /** Parsed native flow parameters, for flow replies. */
  params?: unknown
  /** Id of the message that was answered. */
  quotedId?: string
}

/** Normalized message produced by the WhatsApp adapter. */
export interface InternalMessage {
  id: string
  chatJid: string
  senderJid: string
  isGroup: boolean
  fromMe: boolean
  text: string | null
  hasMedia: boolean
  mentions: string[]
  quotedId?: string
  /** Sender of the quoted message, when the message is a reply. */
  quotedSenderJid?: string
  /** Alternative identity of the sender (LID vs phone-number JID), when WhatsApp provides both. */
  senderAltJid?: string
  /** Set when the message is a reply to an interactive message. */
  interactive?: InteractiveReply
  /** Epoch milliseconds, as reported by WhatsApp. */
  timestamp: number
  /** Epoch milliseconds, when this process received the message. */
  receivedAt: number
}

export type GroupParticipantAction = 'add' | 'remove' | 'promote' | 'demote'
export type GroupSetting = 'announcement' | 'not_announcement' | 'locked' | 'unlocked'

export interface GroupParticipant {
  id: string
  /** Alternative identity (LID or phone-number JID), when WhatsApp provides it. */
  altId?: string
  admin: 'admin' | 'superadmin' | null
}

export interface GroupInfo {
  subject: string
  description: string | null
  participants: GroupParticipant[]
  announce: boolean
}

export interface MediaPayload {
  kind: 'image' | 'video' | 'audio' | 'document' | 'sticker'
  buffer: Buffer
  mimetype?: string
  caption?: string
  fileName?: string
  ptt?: boolean
}

/** A quick-reply button of an interactive message. */
export interface InteractiveButton {
  id: string
  text: string
}

/** Interactive message content (quick-reply buttons) sent by the bot. */
export interface InteractiveMessage {
  body: string
  header?: string
  footer?: string
  buttons: InteractiveButton[]
}

/**
 * Operations exposed to commands. Implemented by the WhatsApp gateway in
 * production and by a fake in tests, so commands never depend on Baileys.
 */
export interface WhatsAppActions {
  getBotJids(): string[]
  getGroupInfo(jid: string): Promise<GroupInfo | undefined>
  updateGroupParticipants(jid: string, participants: string[], action: GroupParticipantAction): Promise<void>
  updateGroupSetting(jid: string, setting: GroupSetting): Promise<void>
  updateGroupSubject(jid: string, subject: string): Promise<void>
  updateGroupDescription(jid: string, description: string): Promise<void>
  getGroupInviteCode(jid: string): Promise<string | undefined>
  revokeGroupInviteCode(jid: string): Promise<string | undefined>
  joinGroup(code: string): Promise<string | undefined>
  leaveGroup(jid: string): Promise<void>
  updateBlockStatus(jid: string, action: 'block' | 'unblock'): Promise<void>
  downloadMedia(messageId: string): Promise<MediaPayload | undefined>
  sendMedia(jid: string, media: MediaPayload): Promise<void>
  sendPoll(jid: string, name: string, options: string[], multiSelect?: boolean): Promise<void>
  /** Sends quick-reply buttons and returns the WhatsApp id of the sent message, when available. */
  sendInteractive(jid: string, message: InteractiveMessage): Promise<string | undefined>
  sendTextWithMentions(jid: string, text: string, mentions: string[]): Promise<void>
}

/** Boundary between the application and WhatsApp. */
export interface WhatsAppGateway extends WhatsAppActions {
  sendText(jid: string, text: string): Promise<void>
  sendTyping(jid: string): Promise<void>
  onMessage(handler: (message: InternalMessage) => void): void
  connect(): Promise<void>
  disconnect(): Promise<void>
  /** JIDs of the bot account (phone-number JID and LID), once connected. */
  getBotJids(): string[]
}
