import type { Clock } from '../../core/clock.js'
import { RateLimitError } from '../../core/errors.js'
import type { Middleware } from './index.js'

interface TokenBucket {
  tokens: number
  updatedAt: number
}

const MAX_TRACKED_SENDERS = 10_000

/**
 * Token-bucket rate limit per sender. The bucket holds one minute worth of
 * commands and refills continuously.
 */
export function createRateLimitMiddleware(clock: Clock, limitPerMinute: number): Middleware {
  const buckets = new Map<string, TokenBucket>()
  const capacity = Math.max(1, limitPerMinute)
  const refillPerMs = capacity / 60_000

  return async (ctx, next) => {
    const key = ctx.message.senderJid
    const now = clock.now()

    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { tokens: capacity, updatedAt: now }
      buckets.set(key, bucket)
    }

    const elapsed = Math.max(0, now - bucket.updatedAt)
    bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * refillPerMs)
    bucket.updatedAt = now

    if (bucket.tokens < 1) {
      throw new RateLimitError()
    }

    bucket.tokens -= 1

    if (buckets.size > MAX_TRACKED_SENDERS) {
      const oldest = buckets.keys().next().value
      if (oldest !== undefined) buckets.delete(oldest)
    }

    await next()
  }
}
