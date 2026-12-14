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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Builds a case-insensitive pattern for a bot name. CamelCase and separators
 * are treated as optional word breaks, so "ZirconiumAssistant" matches
 * "zirconium assistant", "zirconium-assistant" and "zirconiumassistant".
 * Word boundaries keep short names like "Zircon" from matching inside
 * longer words such as "zirconium".
 */
function namePattern(name: string): RegExp | null {
  const parts = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map(escapeRegExp)
  if (parts.length === 0) return null
  return new RegExp(`\\b${parts.join('[\\s_-]*')}\\b`, 'i')
}

/** True when the text calls the bot by one of its names. */
export function mentionsBotName(text: string, names: readonly string[]): boolean {
  return names.some((name) => {
    const pattern = namePattern(name)
    return pattern !== null && pattern.test(text)
  })
}

/**
 * Decides whether a plain (non-command) message should receive an AI reply.
 * Direct messages are eligible. In groups, the bot must be mentioned, named,
 * or the message must be a reply to one of the bot's messages.
 */
export function isAutoReplyEligible(
  message: InternalMessage,
  botJids: readonly string[],
  botNames: readonly string[] = [],
): boolean {
  if (message.fromMe) return false
  if (!message.text) return false
  if (!message.isGroup) return true
  if (botJids.length === 0 && botNames.length === 0) return false
  if (message.mentions.some((mention) => botJids.includes(mention))) return true
  if (message.quotedSenderJid !== undefined && botJids.includes(message.quotedSenderJid)) return true
  return mentionsBotName(message.text, botNames)
}
