import type { InternalMessage } from '../whatsapp/types.js'

/**
 * Decides whether a plain (non-command) message should receive an AI reply.
 * Direct messages are eligible; group messages must mention one of the
 * bot's known identities (phone-number JID or LID).
 */
export function isAutoReplyEligible(
  message: InternalMessage,
  botJids: readonly string[],
): boolean {
  if (message.fromMe) return false
  if (!message.text) return false
  if (!message.isGroup) return true
  if (botJids.length === 0) return false
  return message.mentions.some((mention) => botJids.includes(mention))
}
