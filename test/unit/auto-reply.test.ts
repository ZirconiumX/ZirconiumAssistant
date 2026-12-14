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

  it('allows group replies to a bot message without a mention', () => {
    const message = makeMessage({ text: 'explain more', isGroup: true, quotedSenderJid: BOT_JID })
    expect(isAutoReplyEligible(message, [BOT_JID, BOT_LID])).toBe(true)
  })

  it('matches a reply when the quoted sender is the bot LID', () => {
    const message = makeMessage({ text: 'explain more', isGroup: true, quotedSenderJid: BOT_LID })
    expect(isAutoReplyEligible(message, [BOT_JID, BOT_LID])).toBe(true)
  })

  it('does not allow group replies to other people', () => {
    const message = makeMessage({
      text: 'hi',
      isGroup: true,
      quotedSenderJid: '628555@s.whatsapp.net',
    })
    expect(isAutoReplyEligible(message, [BOT_JID])).toBe(false)
  })

  it('allows group messages that call the bot by name', () => {
    const message = makeMessage({ text: 'hey Zirconium Assistant, apa kabar', isGroup: true })
    expect(isAutoReplyEligible(message, [BOT_JID], ['ZirconiumAssistant'])).toBe(true)
  })

  it('matches the bot name regardless of case and separators', () => {
    const message = makeMessage({ text: 'zirconium-assistant tolong jelaskan', isGroup: true })
    expect(isAutoReplyEligible(message, [BOT_JID], ['ZirconiumAssistant'])).toBe(true)
  })

  it('supports short names such as the persona name', () => {
    const message = makeMessage({ text: 'hey Zircon, apa kabar', isGroup: true })
    expect(isAutoReplyEligible(message, [BOT_JID], ['ZirconiumAssistant', 'Zircon'])).toBe(true)
  })

  it('does not match a short name inside a longer word', () => {
    const message = makeMessage({ text: 'zirconium is a chemical element', isGroup: true })
    expect(isAutoReplyEligible(message, [BOT_JID], ['Zircon'])).toBe(false)
  })

  it('does not match a different name', () => {
    const message = makeMessage({ text: 'hey OtherBot', isGroup: true })
    expect(isAutoReplyEligible(message, [BOT_JID], ['ZirconiumAssistant'])).toBe(false)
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
