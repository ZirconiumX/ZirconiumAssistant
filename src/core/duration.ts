const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const UNIT_MS: Record<string, number> = { s: SECOND, m: MINUTE, h: HOUR, d: DAY }

/**
 * Parses a human duration such as `30s`, `10m`, `1h30m` or `2d`.
 * A bare number is interpreted as minutes. Returns null when invalid.
 */
export function parseDuration(input: string): number | null {
  const value = input.trim().toLowerCase()
  if (value.length === 0) return null

  if (/^\d+$/.test(value)) return Number(value) * MINUTE
  if (!/^(?:\d+[smhd])+$/.test(value)) return null

  let total = 0
  for (const match of value.matchAll(/(\d+)([smhd])/g)) {
    const amount = Number(match[1])
    const unit = UNIT_MS[match[2] ?? '']
    if (unit === undefined) return null
    total += amount * unit
  }
  return total
}
