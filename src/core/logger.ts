import { pino, type Logger } from 'pino'

export type { Logger }

export function createLogger(level: string): Logger {
  return pino({
    level,
    base: undefined,
    timestamp: pino.stdTimeFunctions.isoTime,
  })
}

/** Logger used where third-party output would be noise (e.g. Baileys internals). */
export function silentLogger(): Logger {
  return pino({ level: 'silent' })
}
