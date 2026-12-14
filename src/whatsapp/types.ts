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
  /** Epoch milliseconds, as reported by WhatsApp. */
  timestamp: number
  /** Epoch milliseconds, when this process received the message. */
  receivedAt: number
}

/** Boundary between the application and WhatsApp. */
export interface WhatsAppGateway {
  sendText(jid: string, text: string): Promise<void>
  sendTyping(jid: string): Promise<void>
  onMessage(handler: (message: InternalMessage) => void): void
  connect(): Promise<void>
  disconnect(): Promise<void>
  /** JIDs of the bot account (phone-number JID and LID), once connected. */
  getBotJids(): string[]
}
