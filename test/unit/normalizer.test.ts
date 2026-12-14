import type { WAMessage } from '@whiskeysockets/baileys'
import { describe, expect, it } from 'vitest'
import { createFixedClock } from '../../src/core/clock.js'
import { normalizeMessage } from '../../src/whatsapp/normalizer.js'

const clock = createFixedClock(5000)

function raw(overrides: Partial<WAMessage> = {}): WAMessage {
  return {
    key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id: 'MSG1' },
    message: { conversation: 'hello' },
    messageTimestamp: 1000,
    ...overrides,
  } as WAMessage
}

describe('normalizeMessage', () => {
  it('normalizes a direct text message', () => {
    expect(normalizeMessage(raw(), clock)).toMatchObject({
      id: 'MSG1',
      chatJid: '628111@s.whatsapp.net',
      senderJid: '628111@s.whatsapp.net',
      isGroup: false,
      fromMe: false,
      text: 'hello',
      hasMedia: false,
      timestamp: 1_000_000,
      receivedAt: 5000,
    })
  })

  it('uses the group participant as sender and strips the device suffix', () => {
    const result = normalizeMessage(
      raw({
        key: {
          remoteJid: '123@g.us',
          fromMe: false,
          id: 'MSG2',
          participant: '628222:7@s.whatsapp.net',
        },
      }),
      clock,
    )
    expect(result?.isGroup).toBe(true)
    expect(result?.senderJid).toBe('628222@s.whatsapp.net')
  })

  it('prefers participantAlt when the participant is a LID', () => {
    const result = normalizeMessage(
      raw({
        key: {
          remoteJid: '123@g.us',
          fromMe: false,
          id: 'MSG3',
          participant: '111@lid',
          participantAlt: '628333@s.whatsapp.net',
        },
      }),
      clock,
    )
    expect(result?.senderJid).toBe('628333@s.whatsapp.net')
  })

  it('keeps the alternative identity of the sender', () => {
    const result = normalizeMessage(
      raw({
        key: {
          remoteJid: '123@g.us',
          fromMe: false,
          id: 'MSG3B',
          participant: '111@lid',
          participantAlt: '628333@s.whatsapp.net',
        },
      }),
      clock,
    )
    expect(result?.senderJid).toBe('628333@s.whatsapp.net')
    expect(result?.senderAltJid).toBe('111@lid')
  })

  it('extracts captions from media messages', () => {
    const result = normalizeMessage(raw({ message: { imageMessage: { caption: 'look' } } }), clock)
    expect(result?.text).toBe('look')
    expect(result?.hasMedia).toBe(true)
  })

  it('keeps media-only messages with a media flag', () => {
    const result = normalizeMessage(raw({ message: { imageMessage: {} } }), clock)
    expect(result?.text).toBeNull()
    expect(result?.hasMedia).toBe(true)
  })

  it('extracts mentions, the quoted id and the quoted sender', () => {
    const result = normalizeMessage(
      raw({
        message: {
          extendedTextMessage: {
            text: 'hi @628444',
            contextInfo: {
              mentionedJid: ['628444:2@s.whatsapp.net'],
              stanzaId: 'QUOTED',
              participant: '628000:3@s.whatsapp.net',
            },
          },
        },
      }),
      clock,
    )
    expect(result?.mentions).toEqual(['628444@s.whatsapp.net'])
    expect(result?.quotedId).toBe('QUOTED')
    expect(result?.quotedSenderJid).toBe('628000@s.whatsapp.net')
  })

  it('extracts button and list replies as interactive responses', () => {
    const buttons = normalizeMessage(
      raw({
        message: {
          buttonsResponseMessage: {
            selectedButtonId: 'yes',
            selectedDisplayText: 'Yes',
            contextInfo: { stanzaId: 'BOT-MSG-1' },
          },
        } as WAMessage['message'],
      }),
      clock,
    )
    expect(buttons?.interactive).toEqual({
      type: 'buttons',
      id: 'yes',
      text: 'Yes',
      quotedId: 'BOT-MSG-1',
    })
    expect(buttons?.text).toBe('Yes')

    const list = normalizeMessage(
      raw({
        message: {
          listResponseMessage: {
            title: 'Tea',
            singleSelectReply: { selectedRowId: 'tea' },
            contextInfo: { stanzaId: 'BOT-MSG-2' },
          },
        } as WAMessage['message'],
      }),
      clock,
    )
    expect(list?.interactive).toEqual({ type: 'list', id: 'tea', text: 'Tea', quotedId: 'BOT-MSG-2' })
  })

  it('extracts native flow replies with parsed params', () => {
    const result = normalizeMessage(
      raw({
        message: {
          interactiveResponseMessage: {
            body: { text: 'Sent' },
            nativeFlowResponseMessage: {
              name: 'galaxy_message',
              paramsJson: JSON.stringify({ id: 'row-1', flow_token: 'abc' }),
            },
            contextInfo: { stanzaId: 'BOT-MSG-3' },
          },
        } as WAMessage['message'],
      }),
      clock,
    )

    expect(result?.interactive).toMatchObject({
      type: 'native_flow',
      id: 'row-1',
      text: 'Sent',
      name: 'galaxy_message',
      params: { id: 'row-1', flow_token: 'abc' },
      quotedId: 'BOT-MSG-3',
    })
  })

  it('ignores messages the bot should not process', () => {
    expect(normalizeMessage(raw({ key: { remoteJid: 'status@broadcast', id: 'S' } }), clock)).toBeNull()
    expect(normalizeMessage(raw({ key: { remoteJid: '123@newsletter', id: 'N' } }), clock)).toBeNull()
    expect(normalizeMessage(raw({ message: { protocolMessage: {} } }), clock)).toBeNull()
    expect(normalizeMessage(raw({ message: { reactionMessage: {} } }), clock)).toBeNull()
    expect(normalizeMessage(raw({ message: null }), clock)).toBeNull()
    expect(normalizeMessage(raw({ key: { remoteJid: null, id: 'X' } }), clock)).toBeNull()
  })
})
