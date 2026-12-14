import type { InternalMessage } from '../whatsapp/types.js'

/**
 * Decides whether a plain (non-command) message should receive an AI reply.
 * Direct messages are eligible; group messages must mention the bot.
 */
export function isAutoReplyEligible(message: InternalMessage, botJid: string | undefined): boolean {
  if (message.fromMe) return false
  if (!message.text) return false
  if (!message.isGroup) return true
  if (!botJid) return false
  return message.mentions.includes(botJid)
}
