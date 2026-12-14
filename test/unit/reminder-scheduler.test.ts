import { describe, expect, it } from 'vitest'
import { createFixedClock } from '../../src/core/clock.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { ReminderScheduler } from '../../src/services/reminder-scheduler.js'

function setup(sendImpl: (jid: string, text: string) => Promise<void>) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1000)
  const sent: Array<{ jid: string; text: string }> = []
  const scheduler = new ReminderScheduler({
    repos,
    clock,
    logger: silentLogger(),
    send: async (jid, text) => {
      await sendImpl(jid, text)
      sent.push({ jid, text })
    },
  })
  return { db, repos, clock, scheduler, sent }
}

describe('ReminderScheduler', () => {
  it('sends due reminders once and marks them as sent', async () => {
    const { db, repos, clock, scheduler, sent } = setup(async () => {})
    repos.reminders.create('chat@s.whatsapp.net', 'user@s.whatsapp.net', 'buy milk', 2000)

    await scheduler.tick()
    expect(sent).toEqual([])

    clock.set(2000)
    await scheduler.tick()
    expect(sent).toEqual([{ jid: 'chat@s.whatsapp.net', text: '⏰ Reminder: buy milk' }])
    expect(repos.reminders.countPending()).toBe(0)

    await scheduler.tick()
    expect(sent).toHaveLength(1)
    db.close()
  })

  it('keeps a reminder pending when sending fails and retries later', async () => {
    let fail = true
    const { db, repos, clock, scheduler, sent } = setup(async () => {
      if (fail) throw new Error('socket down')
    })
    repos.reminders.create('chat@s.whatsapp.net', 'user@s.whatsapp.net', 'ping', 2000)
    clock.set(2000)

    await scheduler.tick()
    expect(sent).toEqual([])
    expect(repos.reminders.countPending()).toBe(1)

    fail = false
    await scheduler.tick()
    expect(sent).toHaveLength(1)
    expect(repos.reminders.countPending()).toBe(0)
    db.close()
  })
})
