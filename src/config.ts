import { z } from 'zod'
import { ConfigError } from './core/errors.js'
import { normalizeJid } from './core/jid.js'
import { normalizePhoneNumber } from './core/phone.js'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  COMMAND_PREFIX: z.string().min(1).max(3).default('/'),
  WHATSAPP_AUTH_DIR: z.string().min(1).default('./data/auth'),
  WHATSAPP_AUTH_METHOD: z.enum(['qr', 'pairing']).default('pairing'),
  WHATSAPP_PHONE_NUMBER: z.string().default(''),
  DATABASE_PATH: z.string().min(1).default('./data/zirconium.db'),
  OWNER_JIDS: z.string().default(''),
  AI_MODE_DEFAULT: z.enum(['on', 'off']).default('off'),
  OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_MODEL: z.string().min(1).default('gpt-4o-mini'),
  DEFAULT_PERSONA: z.string().min(1).default('zircon'),
  MEMORY_WINDOW_TOKENS: z.coerce.number().int().positive().default(4000),
  SUMMARY_TRIGGER_TOKENS: z.coerce.number().int().positive().default(3000),
  DAILY_TOKEN_LIMIT: z.coerce.number().int().positive().default(50_000),
  AGENT_MAX_STEPS: z.coerce.number().int().positive().max(50).default(10),
  SEARCH_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().url().optional(),
  ),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
  MAX_INPUT_CHARS: z.coerce.number().int().positive().default(2000),
  COMMAND_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
})

export interface Config {
  nodeEnv: 'development' | 'test' | 'production'
  logLevel: string
  commandPrefix: string
  whatsappAuthDir: string
  whatsappAuthMethod: 'qr' | 'pairing'
  whatsappPhoneNumber: string | undefined
  databasePath: string
  ownerJids: ReadonlySet<string>
  aiModeDefault: boolean
  openAiBaseUrl: string
  openAiApiKey: string
  openAiModel: string
  defaultPersona: string
  memoryWindowTokens: number
  summaryTriggerTokens: number
  dailyTokenLimit: number
  agentMaxSteps: number
  searchUrl: string | undefined
  rateLimitPerMinute: number
  maxInputChars: number
  commandTimeoutMs: number
}

/**
 * Reads and validates the environment. Throws ConfigError with a readable
 * message when a value is invalid, so the process fails fast at startup.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ')
    throw new ConfigError(`Invalid environment configuration: ${details}`)
  }

  const data = parsed.data
  const ownerJids = new Set(
    data.OWNER_JIDS.split(',')
      .map((entry) => normalizeJid(entry))
      .filter((jid) => jid.length > 0),
  )

  let whatsappPhoneNumber: string | undefined
  if (data.WHATSAPP_PHONE_NUMBER.trim().length > 0) {
    const normalized = normalizePhoneNumber(data.WHATSAPP_PHONE_NUMBER)
    if (!normalized) {
      throw new ConfigError('WHATSAPP_PHONE_NUMBER must contain 8-15 digits including the country code.')
    }
    whatsappPhoneNumber = normalized
  }
  if (data.WHATSAPP_AUTH_METHOD === 'pairing' && !whatsappPhoneNumber) {
    throw new ConfigError('WHATSAPP_PHONE_NUMBER is required when WHATSAPP_AUTH_METHOD is "pairing".')
  }

  return {
    nodeEnv: data.NODE_ENV,
    logLevel: data.LOG_LEVEL,
    commandPrefix: data.COMMAND_PREFIX,
    whatsappAuthDir: data.WHATSAPP_AUTH_DIR,
    whatsappAuthMethod: data.WHATSAPP_AUTH_METHOD,
    whatsappPhoneNumber,
    databasePath: data.DATABASE_PATH,
    ownerJids,
    aiModeDefault: data.AI_MODE_DEFAULT === 'on',
    openAiBaseUrl: data.OPENAI_BASE_URL,
    openAiApiKey: data.OPENAI_API_KEY,
    openAiModel: data.OPENAI_MODEL,
    defaultPersona: data.DEFAULT_PERSONA,
    memoryWindowTokens: data.MEMORY_WINDOW_TOKENS,
    summaryTriggerTokens: data.SUMMARY_TRIGGER_TOKENS,
    dailyTokenLimit: data.DAILY_TOKEN_LIMIT,
    agentMaxSteps: data.AGENT_MAX_STEPS,
    searchUrl: data.SEARCH_URL,
    rateLimitPerMinute: data.RATE_LIMIT_PER_MINUTE,
    maxInputChars: data.MAX_INPUT_CHARS,
    commandTimeoutMs: data.COMMAND_TIMEOUT_MS,
  }
}
