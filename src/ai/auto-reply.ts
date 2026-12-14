import type { InternalMessage } from '../whatsapp/types.js'

/** Invisible isolate characters WhatsApp may wrap around mention tokens. */
const MENTION_ISOLATES = /[\u2068\u2069]/g

/**
 * Removes WhatsApp mention tokens (e.g. `@209337477787865`) from message text
 * before it is sent to the AI. Only mentions reported by the adapter are
 * removed, so ordinary `@` text is preserved.
 */
export function stripMentionTokens(text: string, mentions: readonly string[]): string {
  let result = text.replace(MENTION_ISOLATES, '')
  for (const mention of mentions) {
    const user = mention.split('@')[0]
    if (!user) continue
    result = result.split(`@${user}`).join(' ')
  }
  return result.replace(/[ \t]+/g, ' ').trim()
}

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
