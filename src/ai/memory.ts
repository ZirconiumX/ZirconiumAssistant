import type { MessageRecord } from '../db/records.js'
import { estimateTokens } from './tokens.js'

/**
 * Returns the most recent messages that fit within the token budget,
 * preserving chronological order. At least the newest message is kept.
 */
export function selectWindow(history: MessageRecord[], budgetTokens: number): MessageRecord[] {
  if (history.length === 0) return []

  let used = 0
  let start = history.length
  for (let i = history.length - 1; i >= 0; i--) {
    const message = history[i]
    if (!message) continue
    const cost = estimateTokens(message.content)
    if (used + cost > budgetTokens && start < history.length) break
    used += cost
    start = i
  }
  return history.slice(start)
}
