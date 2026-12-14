import { describe, expect, it } from 'vitest'
import { isAutoReplyEligible, stripMentionTokens } from '../../src/ai/auto-reply.js'
import { makeMessage } from '../fixtures/context.js'

const BOT_JID = '628000@s.whatsapp.net'
const BOT_LID = '111@lid'

describe('isAutoReplyEligible', () => {
  it('allows direct messages with text', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi' }), [BOT_JID])).toBe(true)
  })

  it('rejects messages sent by the bot itself', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi', fromMe: true }), [BOT_JID])).toBe(false)
  })

  it('rejects messages without text', () => {
    expect(isAutoReplyEligible(makeMessage({ text: null, hasMedia: true }), [BOT_JID])).toBe(false)
  })

  it('requires a mention in groups', () => {
    expect(isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true }), [BOT_JID])).toBe(false)
    expect(
      isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true, mentions: [BOT_JID] }), [BOT_JID]),
    ).toBe(true)
  })

  it('matches a mention that uses the bot LID instead of the phone-number JID', () => {
    const message = makeMessage({ text: 'hi', isGroup: true, mentions: [BOT_LID] })
    expect(isAutoReplyEligible(message, [BOT_JID, BOT_LID])).toBe(true)
  })

  it('rejects group messages when no bot identity is known', () => {
    expect(
      isAutoReplyEligible(makeMessage({ text: 'hi', isGroup: true, mentions: [BOT_JID] }), []),
    ).toBe(false)
  })
})

describe('stripMentionTokens', () => {
  it('removes mention tokens reported by the adapter', () => {
    expect(stripMentionTokens('@209337477787865 apa kabar', ['209337477787865@lid'])).toBe('apa kabar')
  })

  it('removes tokens wrapped in invisible isolates', () => {
    expect(stripMentionTokens('@\u2068209337477787865\u2069 apa kabar', ['209337477787865@lid'])).toBe(
      'apa kabar',
    )
  })

  it('keeps ordinary @ text', () => {
    expect(stripMentionTokens('email me @ example.com', [BOT_JID])).toBe('email me @ example.com')
  })

  it('returns an empty string when only mentions remain', () => {
    expect(stripMentionTokens('@209337477787865', ['209337477787865@lid'])).toBe('')
  })
})
