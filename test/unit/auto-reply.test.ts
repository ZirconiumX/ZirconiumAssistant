import { describe, expect, it } from 'vitest'
import { isAutoReplyEligible } from '../../src/ai/auto-reply.js'
import { makeMessage } from '../fixtures/context.js'

const BOT_JID = '628000@s.whatsapp.net'

describe('isAutoReplyEligible', () => {
  it('allows direct messages with text', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi' }), BOT_JID)).toBe(true)
  })

  it('rejects messages sent by the bot itself', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi', fromMe: true }), BOT_JID)).toBe(false)
  })

  it('rejects messages without text', () => {
    expect(isAutoReplyEligible(makeMessage({ text: null, hasMedia: true }), BOT_JID)).toBe(false)
  })

  it('requires a mention in groups', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true }), BOT_JID)).toBe(false)
    expect(
      isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true, mentions: [BOT_JID] }), BOT_JID),
    ).toBe(true)
  })

  it('rejects group messages when the bot JID is unknown', () => {
    expect(
      isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true, mentions: [BOT_JID] }), undefined),
    ).toBe(false)
  })
})
