import { describe, expect, it } from 'vitest'
import { calcCommand } from '../../src/commands/utility/calc.js'
import { remindCommand } from '../../src/commands/utility/remind.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/remind', () => {
  it('stores a reminder and confirms it', async () => {
    const { ctx, replies, clock } = createContextHarness({
      command: remindCommand,
      clockStart: 1000,
      args: ['10m', 'buy', 'milk'],
    })

    await remindCommand.run(ctx)

    expect(replies[0]).toContain('10m')
    const due = ctx.db.reminders.listDue(clock.now() + 600_000)
    expect(due).toHaveLength(1)
    expect(due[0]?.message).toBe('buy milk')
    expect(due[0]?.chatJid).toBe(ctx.message.chatJid)
    expect(due[0]?.senderJid).toBe(ctx.message.senderJid)
  })

  it('rejects an invalid duration', async () => {
    const { ctx, replies } = createContextHarness({
      command: remindCommand,
      args: ['soon', 'buy milk'],
    })

    await remindCommand.run(ctx)

    expect(replies[0]).toContain('Invalid duration')
    expect(ctx.db.reminders.countPending()).toBe(0)
  })

  it('enforces the minimum duration', async () => {
    const { ctx, replies } = createContextHarness({
      command: remindCommand,
      args: ['1s', 'too soon'],
    })

    await remindCommand.run(ctx)
    expect(replies[0]).toContain('at least 10 seconds')
    expect(ctx.db.reminders.countPending()).toBe(0)
  })

  it('shows usage when the text is missing', async () => {
    const { ctx, replies } = createContextHarness({ command: remindCommand, args: ['10m'] })
    await remindCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})

describe('/calc', () => {
  it('evaluates an expression', async () => {
    const { ctx, replies } = createContextHarness({
      command: calcCommand,
      args: ['(1', '+', '2)', '*', '3'],
    })

    await calcCommand.run(ctx)
    expect(replies[0]).toBe('(1 + 2) * 3 = 9')
  })

  it('reports invalid expressions', async () => {
    const { ctx, replies } = createContextHarness({ command: calcCommand, args: ['1', '+'] })
    await calcCommand.run(ctx)
    expect(replies[0]).toContain('Cannot calculate')
  })

  it('shows usage without an expression', async () => {
    const { ctx, replies } = createContextHarness({ command: calcCommand })
    await calcCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})
