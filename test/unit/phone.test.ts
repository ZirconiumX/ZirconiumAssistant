import { describe, expect, it } from 'vitest'
import { normalizePhoneNumber } from '../../src/core/phone.js'

describe('normalizePhoneNumber', () => {
  it('keeps only digits', () => {
    expect(normalizePhoneNumber('+62 (812) 3456-7890')).toBe('6281234567890')
  })

  it('rejects numbers outside 8-15 digits', () => {
    expect(normalizePhoneNumber('123')).toBeNull()
    expect(normalizePhoneNumber('1234567890123456')).toBeNull()
    expect(normalizePhoneNumber('')).toBeNull()
    expect(normalizePhoneNumber('no digits')).toBeNull()
  })
})
