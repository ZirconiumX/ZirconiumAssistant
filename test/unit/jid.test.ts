import { describe, expect, it } from 'vitest'
import { isGroupJid, normalizeJid, stripDeviceSuffix } from '../../src/core/jid.js'

describe('stripDeviceSuffix', () => {
  it('removes the device part of a JID', () => {
    expect(stripDeviceSuffix('628123:4@s.whatsapp.net')).toBe('628123@s.whatsapp.net')
    expect(stripDeviceSuffix('628123@s.whatsapp.net')).toBe('628123@s.whatsapp.net')
    expect(stripDeviceSuffix('123@g.us')).toBe('123@g.us')
  })

  it('leaves inputs without a server untouched', () => {
    expect(stripDeviceSuffix('628123')).toBe('628123')
  })
})

describe('normalizeJid', () => {
  it('turns phone numbers into WhatsApp JIDs', () => {
    expect(normalizeJid('+62 812-345')).toBe('62812345@s.whatsapp.net')
  })

  it('keeps an existing JID and normalizes its case', () => {
    expect(normalizeJid('628123:4@s.whatsapp.net')).toBe('628123@s.whatsapp.net')
    expect(normalizeJid('ABC@Example.COM')).toBe('abc@example.com')
  })

  it('returns an empty string for unusable input', () => {
    expect(normalizeJid('')).toBe('')
    expect(normalizeJid('no digits here')).toBe('')
  })
})

describe('isGroupJid', () => {
  it('detects group JIDs', () => {
    expect(isGroupJid('123@g.us')).toBe(true)
    expect(isGroupJid('628123@s.whatsapp.net')).toBe(false)
  })
})
