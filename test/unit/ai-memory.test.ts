import { describe, expect, it } from 'vitest'
import { selectWindow } from '../../src/ai/memory.js'
import { estimateTokens } from '../../src/ai/tokens.js'
import type { MessageRecord } from '../../src/db/records.js'

function record(id: string, content: string): MessageRecord {
  return { id, chatJid: 'chat@s.whatsapp.net', role: 'user', content, tokens: 0, createdAt: Number(id) }
}

describe('estimateTokens', () => {
  it('estimates about four characters per token', () => {
    expect(estimateTokens('')).toBe(0)
    expect(estimateTokens('abcd')).toBe(1)
    expect(estimateTokens('abcde')).toBe(2)
  })
})

describe('selectWindow', () => {
  it('returns the newest messages that fit the budget, in order', () => {
    const history = [record('1', 'a'.repeat(40)), record('2', 'b'.repeat(40)), record('3', 'c'.repeat(40))]
    // Each message is ~10 tokens; a 25-token budget keeps the last two.
    expect(selectWindow(history, 25).map((message) => message.id)).toEqual(['2', '3'])
  })

  it('always keeps the newest message even when it exceeds the budget', () => {
    const history = [record('1', 'x'), record('2', 'y'.repeat(400))]
    expect(selectWindow(history, 5).map((message) => message.id)).toEqual(['2'])
  })

  it('handles empty history', () => {
    expect(selectWindow([], 100)).toEqual([])
  })
})
