import type { Clock } from '../core/clock.js'
import type { Logger } from '../core/logger.js'
import type { Repositories } from '../db/repositories/index.js'

export interface ReminderSchedulerOptions {
  repos: Repositories
  send: (jid: string, text: string) => Promise<void>
  clock: Clock
  logger: Logger
  intervalMs?: number
  batchSize?: number
}

/**
 * Periodically delivers due reminders. A reminder is marked as sent only
 * after the message was delivered, so failures are retried on the next tick.
 */
export class ReminderScheduler {
  private timer: NodeJS.Timeout | null = null
  private ticking = false
  private readonly intervalMs: number
  private readonly batchSize: number

  constructor(private readonly options: ReminderSchedulerOptions) {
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
      const due = this.options.repos.reminders.listDue(now, this.batchSize)
      for (const reminder of due) {
        try {
          await this.options.send(reminder.chatJid, `⏰ Reminder: ${reminder.message}`)
          this.options.repos.reminders.markSent(reminder.id, this.options.clock.now())
        } catch (error) {
          this.options.logger.warn(
            { err: error, reminderId: reminder.id, chatJid: reminder.chatJid },
            'failed to send reminder; will retry',
          )
        }
      }
    } finally {
      this.ticking = false
    }
  }
}
