import { describe, expect, it } from 'vitest'
import { chunkText, formatDuration } from '../../src/core/text.js'

describe('chunkText', () => {
  it('returns no chunks for empty text', () => {
    expect(chunkText('')).toEqual([])
  })

  it('returns the text unchanged when it fits', () => {
    expect(chunkText('short', 10)).toEqual(['short'])
  })

  it('never exceeds the limit and preserves content', () => {
    const text = 'word '.repeat(50).trim()
    const chunks = chunkText(text, 30)

    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(30)
    expect(chunks.join(' ')).toBe(text)
  })

  it('prefers newline boundaries', () => {
    expect(chunkText('line1\nline2\nline3', 12)).toEqual(['line1\nline2', 'line3'])
  })

  it('rejects a non-positive limit', () => {
    expect(() => chunkText('text', 0)).toThrow(RangeError)
  })
})

describe('formatDuration', () => {
  it('formats zero', () => {
    expect(formatDuration(0)).toBe('0s')
  })

  it('formats seconds and minutes', () => {
    expect(formatDuration(65_000)).toBe('1m 5s')
  })

  it('formats hours and days', () => {
    expect(formatDuration(90_063_000)).toBe('1d 1h 1m 3s')
  })

  it('clamps invalid input', () => {
    expect(formatDuration(Number.NaN)).toBe('0s')
    expect(formatDuration(-5)).toBe('0s')
  })
})
