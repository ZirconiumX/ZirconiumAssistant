import { describe, expect, it } from 'vitest'
import { MessageDeduplicator } from '../../src/pipeline/dedupe.js'

describe('MessageDeduplicator', () => {
  it('reports the first occurrence once', () => {
    const dedupe = new MessageDeduplicator()
    expect(dedupe.isDuplicate('a')).toBe(false)
    expect(dedupe.isDuplicate('a')).toBe(true)
    expect(dedupe.isDuplicate('b')).toBe(false)
  })

  it('evicts the oldest entry when full', () => {
    const dedupe = new MessageDeduplicator(2)
    expect(dedupe.isDuplicate('a')).toBe(false)
    expect(dedupe.isDuplicate('b')).toBe(false)
    expect(dedupe.isDuplicate('c')).toBe(false)

    // "a" was evicted, so it is treated as new again.
    expect(dedupe.isDuplicate('a')).toBe(false)
    expect(dedupe.isDuplicate('c')).toBe(true)
  })
})
