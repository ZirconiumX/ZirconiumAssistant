import { describe, expect, it } from 'vitest'
import { parseDuration } from '../../src/core/duration.js'

describe('parseDuration', () => {
  it('parses single units', () => {
    expect(parseDuration('30s')).toBe(30_000)
    expect(parseDuration('10m')).toBe(600_000)
    expect(parseDuration('2h')).toBe(7_200_000)
    expect(parseDuration('1d')).toBe(86_400_000)
  })

  it('parses compound durations', () => {
    expect(parseDuration('1h30m')).toBe(5_400_000)
    expect(parseDuration('1d2h3m4s')).toBe(93_784_000)
  })

  it('treats a bare number as minutes', () => {
    expect(parseDuration('15')).toBe(900_000)
  })

  it('is case-insensitive and tolerates whitespace', () => {
    expect(parseDuration(' 10M ')).toBe(600_000)
  })

  it('parses zero', () => {
    expect(parseDuration('0s')).toBe(0)
  })

  it('rejects invalid input', () => {
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(parseDuration('10x')).toBeNull()
    expect(parseDuration('1h junk')).toBeNull()
    expect(parseDuration('-5m')).toBeNull()
    expect(parseDuration('1.5h')).toBeNull()
  })
})
