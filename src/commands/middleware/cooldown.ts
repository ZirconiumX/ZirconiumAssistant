import type { Clock } from '../../core/clock.js'
import type { Middleware } from './index.js'

const MAX_TRACKED_KEYS = 10_000
const STALE_AFTER_MS = 60 * 60 * 1000

/** Enforces the per-command, per-user cooldown declared in command metadata. */
export function createCooldownMiddleware(clock: Clock): Middleware {
  const lastRun = new Map<string, number>()

  return async (ctx, next) => {
    const seconds = ctx.command.cooldown ?? 0
    if (seconds <= 0) {
      await next()
      return
    }

    const key = `${ctx.message.senderJid}:${ctx.command.name}`
    const now = clock.now()
    const previous = lastRun.get(key)

    if (previous !== undefined) {
      const remaining = seconds * 1000 - (now - previous)
      if (remaining > 0) {
        await ctx.reply(`Please wait ${Math.ceil(remaining / 1000)}s before using /${ctx.command.name} again.`)
        return
      }
    }

    lastRun.set(key, now)
    if (lastRun.size > MAX_TRACKED_KEYS) {
      for (const [trackedKey, timestamp] of lastRun) {
        if (now - timestamp > STALE_AFTER_MS) lastRun.delete(trackedKey)
        if (lastRun.size <= MAX_TRACKED_KEYS / 2) break
      }
    }

    await next()
  }
}
