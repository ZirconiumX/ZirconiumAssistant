/** WhatsApp rejects text messages longer than roughly 65k; keep chunks small. */
export const WHATSAPP_TEXT_LIMIT = 4000

/**
 * Splits text into chunks of at most `limit` characters, preferring newline
 * and then space boundaries so messages stay readable.
 */
export function chunkText(text: string, limit = WHATSAPP_TEXT_LIMIT): string[] {
  if (limit <= 0) throw new RangeError('limit must be positive')
  if (text.length === 0) return []
  if (text.length <= limit) return [text]

  const chunks: string[] = []
  let remaining = text
  while (remaining.length > limit) {
    const minUseful = Math.floor(limit / 2)
    let cut = remaining.lastIndexOf('\n', limit)
    if (cut < minUseful) cut = remaining.lastIndexOf(' ', limit)
    if (cut < minUseful) cut = limit
    chunks.push(remaining.slice(0, cut).trimEnd())
    remaining = remaining.slice(cut).trimStart()
  }
  if (remaining.length > 0) chunks.push(remaining)
  return chunks
}

/** Formats a duration in milliseconds as `1d 2h 3m 4s`. */
export function formatDuration(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0
  const totalSeconds = Math.floor(safe / 1000)
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`)
  return parts.join(' ')
}
