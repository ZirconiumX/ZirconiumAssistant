import type { Clock } from '../core/clock.js'
import type { Logger } from '../core/logger.js'
import type { Repositories } from '../db/repositories/index.js'

export interface ScheduledMessageSchedulerOptions {
  repos: Repositories
  send: (jid: string, text: string) => Promise<void>
  clock: Clock
  logger: Logger
  intervalMs?: number
  batchSize?: number
}

/**
 * Delivers scheduled messages when they are due. Messages are marked as sent
 * only after delivery, so failures are retried on the next tick.
 */
export class ScheduledMessageScheduler {
  private timer: NodeJS.Timeout | null = null
  private ticking = false
  private readonly intervalMs: number
  private readonly batchSize: number

  constructor(private readonly options: ScheduledMessageSchedulerOptions) {
    this.intervalMs = options.intervalMs ?? 5000
    this.batchSize = options.batchSize ?? 20
  }

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => void this.tick(), this.intervalMs)
    this.timer.unref?.()
  }

  stop(): void {
    if (!this.timer) return
    clearInterval(this.timer)
    this.timer = null
  }

  async tick(): Promise<void> {
    if (this.ticking) return
    this.ticking = true
    try {
      const now = this.options.clock.now()
      const due = this.options.repos.scheduledMessages.listDue(now, this.batchSize)
      for (const scheduled of due) {
        try {
          await this.options.send(scheduled.chatJid, scheduled.message)
          this.options.repos.scheduledMessages.markSent(scheduled.id, this.options.clock.now())
        } catch (error) {
          this.options.logger.warn(
            { err: error, scheduledId: scheduled.id, chatJid: scheduled.chatJid },
            'failed to send scheduled message; will retry',
          )
        }
      }
    } finally {
      this.ticking = false
    }
  }
}
