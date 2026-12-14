import { CommandError } from '../../core/errors.js'
import type { Middleware } from './index.js'

/** Bounds command execution so a hung command cannot block a chat queue. */
export function createTimeoutMiddleware(timeoutMs: number): Middleware {
  return async (_ctx, next) => {
    let timer: NodeJS.Timeout | undefined
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new CommandError(`Command timed out after ${Math.ceil(timeoutMs / 1000)}s.`)),
        timeoutMs,
      )
    })

    try {
      await Promise.race([next(), timeout])
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
}
