import { describe, expect, it } from 'vitest'
import { createFixedClock } from '../../src/core/clock.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { ScheduledMessageScheduler } from '../../src/services/scheduled-message-scheduler.js'

function setup(sendImpl: (jid: string, text: string) => Promise<void>) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1000)
  const sent: Array<{ jid: string; text: string }> = []
  const scheduler = new ScheduledMessageScheduler({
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

describe('ScheduledMessageScheduler', () => {
  it('sends due messages once', async () => {
    const { db, repos, clock, scheduler, sent } = setup(async () => {})
    repos.scheduledMessages.create('chat@s.whatsapp.net', 'user@s.whatsapp.net', 'hello later', 2000)

    await scheduler.tick()
    expect(sent).toEqual([])

    clock.set(2000)
    await scheduler.tick()
    expect(sent).toEqual([{ jid: 'chat@s.whatsapp.net', text: 'hello later' }])
    expect(repos.scheduledMessages.countPending()).toBe(0)

    await scheduler.tick()
    expect(sent).toHaveLength(1)
    db.close()
  })

  it('keeps the message pending when sending fails', async () => {
    let fail = true
    const { db, repos, clock, scheduler, sent } = setup(async () => {
      if (fail) throw new Error('socket down')
    })
    repos.scheduledMessages.create('chat@s.whatsapp.net', 'user@s.whatsapp.net', 'retry me', 2000)
    clock.set(2000)

    await scheduler.tick()
    expect(sent).toEqual([])
    expect(repos.scheduledMessages.countPending()).toBe(1)

    fail = false
    await scheduler.tick()
    expect(sent).toHaveLength(1)
    expect(repos.scheduledMessages.countPending()).toBe(0)
    db.close()
  })
})
