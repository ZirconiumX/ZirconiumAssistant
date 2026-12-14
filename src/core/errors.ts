export type ErrorCode =
  | 'CONFIG_INVALID'
  | 'DB_ERROR'
  | 'COMMAND_FAILED'
  | 'RATE_LIMITED'
  | 'PROVIDER_ERROR'

interface AppErrorOptions {
  cause?: unknown
  /** Message that is safe to show to the end user. */
  userMessage?: string
}

/**
 * Base class for expected application errors. Errors that carry a
 * `userMessage` are reported to the user verbatim; everything else is logged
 * and replaced with a generic message.
 */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly userMessage: string | undefined

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = new.target.name
    this.code = code
    this.userMessage = options.userMessage
  }
}

export class ConfigError extends AppError {
  constructor(message: string, options: AppErrorOptions = {}) {
    super('CONFIG_INVALID', message, options)
  }
}

export class CommandError extends AppError {
  constructor(message: string, options: AppErrorOptions = {}) {
    super('COMMAND_FAILED', message, { userMessage: message, ...options })
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'You are sending commands too quickly. Please slow down.', options: AppErrorOptions = {}) {
    super('RATE_LIMITED', message, { userMessage: message, ...options })
  }
}

export class DbError extends AppError {
  constructor(message: string, options: AppErrorOptions = {}) {
    super('DB_ERROR', message, options)
  }
}

export class ProviderError extends AppError {
  constructor(message: string, options: AppErrorOptions = {}) {
    super('PROVIDER_ERROR', message, options)
  }
}

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
