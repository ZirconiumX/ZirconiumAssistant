import { describe, expect, it } from 'vitest'
import { loadConfig } from '../../src/config.js'
import { ConfigError } from '../../src/core/errors.js'

describe('loadConfig', () => {
  it('uses sensible defaults', () => {
    const config = loadConfig({})
    expect(config.commandPrefix).toBe('/')
    expect(config.ownerJids.size).toBe(0)
    expect(config.openAiModel).toBe('gpt-4o-mini')
    expect(config.aiModeDefault).toBe(false)
  })

  it('normalizes owner phone numbers and JIDs', () => {
    const config = loadConfig({ OWNER_JIDS: '628111, 628222@s.whatsapp.net' })
    expect([...config.ownerJids].sort()).toEqual([
      '628111@s.whatsapp.net',
      '628222@s.whatsapp.net',
    ])
  })

  it('parses numeric values from the environment', () => {
    const config = loadConfig({ RATE_LIMIT_PER_MINUTE: '5', DAILY_TOKEN_LIMIT: '1000' })
    expect(config.rateLimitPerMinute).toBe(5)
    expect(config.dailyTokenLimit).toBe(1000)
  })

  it('rejects invalid values', () => {
    expect(() => loadConfig({ COMMAND_PREFIX: '' })).toThrow(ConfigError)
    expect(() => loadConfig({ RATE_LIMIT_PER_MINUTE: 'abc' })).toThrow(ConfigError)
    expect(() => loadConfig({ OPENAI_BASE_URL: 'not-a-url' })).toThrow(ConfigError)
  })
})
