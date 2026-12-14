import { describe, expect, it } from 'vitest'
import { loadConfig } from '../../src/config.js'
import { ConfigError } from '../../src/core/errors.js'

describe('loadConfig', () => {
  it('defaults to pairing code authentication, which requires a phone number', () => {
    expect(() => loadConfig({})).toThrow(ConfigError)

    const config = loadConfig({ WHATSAPP_PHONE_NUMBER: '6281234567890' })
    expect(config.whatsappAuthMethod).toBe('pairing')
    expect(config.whatsappPhoneNumber).toBe('6281234567890')
    expect(config.commandPrefix).toBe('/')
    expect(config.ownerJids.size).toBe(0)
    expect(config.openAiModel).toBe('gpt-4o-mini')
    expect(config.aiModeDefault).toBe(false)
  })

  it('normalizes owner phone numbers and JIDs', () => {
    const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr', OWNER_JIDS: '628111, 628222@s.whatsapp.net' })
    expect([...config.ownerJids].sort()).toEqual([
      '628111@s.whatsapp.net',
      '628222@s.whatsapp.net',
    ])
  })

  it('parses numeric values from the environment', () => {
    const config = loadConfig({
      WHATSAPP_AUTH_METHOD: 'qr',
      RATE_LIMIT_PER_MINUTE: '5',
      DAILY_TOKEN_LIMIT: '1000',
    })
    expect(config.rateLimitPerMinute).toBe(5)
    expect(config.dailyTokenLimit).toBe(1000)
  })

  it('supports QR authentication explicitly', () => {
    const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr' })
    expect(config.whatsappAuthMethod).toBe('qr')
    expect(config.whatsappPhoneNumber).toBeUndefined()
  })

  it('normalizes the pairing phone number', () => {
    const config = loadConfig({
      WHATSAPP_AUTH_METHOD: 'pairing',
      WHATSAPP_PHONE_NUMBER: '+62 812-3456-7890',
    })
    expect(config.whatsappAuthMethod).toBe('pairing')
    expect(config.whatsappPhoneNumber).toBe('6281234567890')
  })

  it('requires a valid phone number for pairing', () => {
    expect(() => loadConfig({ WHATSAPP_AUTH_METHOD: 'pairing' })).toThrow(ConfigError)
    expect(() =>
      loadConfig({ WHATSAPP_AUTH_METHOD: 'pairing', WHATSAPP_PHONE_NUMBER: '123' }),
    ).toThrow(ConfigError)
    expect(() => loadConfig({ WHATSAPP_PHONE_NUMBER: 'not a number' })).toThrow(ConfigError)
  })

  it('parses bot aliases', () => {
    const config = loadConfig({
      WHATSAPP_AUTH_METHOD: 'qr',
      BOT_ALIASES: 'Zr, Asisten, Zr',
    })
    expect(config.botAliases).toEqual(['Zr', 'Asisten'])
  })

  it('rejects invalid values', () => {
    expect(() => loadConfig({ COMMAND_PREFIX: '' })).toThrow(ConfigError)
    expect(() => loadConfig({ RATE_LIMIT_PER_MINUTE: 'abc' })).toThrow(ConfigError)
    expect(() => loadConfig({ OPENAI_BASE_URL: 'not-a-url' })).toThrow(ConfigError)
  })
})
