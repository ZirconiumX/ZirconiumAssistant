import { describe, expect, it } from 'vitest'
import { pendingCommand } from '../../src/commands/general/pending.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/pending', () => {
  it('reports when nothing is pending', async () => {
    const { ctx, replies } = createContextHarness({ command: pendingCommand })
    await pendingCommand.run(ctx)
    expect(replies[0]).toBe('No pending actions.')
  })

  it('sends confirm/cancel buttons and binds the message id', async () => {
    const { ctx, whatsapp } = createContextHarness({ command: pendingCommand })
    const action = ctx.pendingActions.set(
      ctx.chat.jid,
      ctx.message.senderJid,
      { description: '/broadcast hi', execute: async () => 'sent' },
      ctx.now(),
    )

    await pendingCommand.run(ctx)

    const calls = whatsapp.calls.filter((call) => call.method === 'sendInteractive')
    expect(calls).toHaveLength(1)
    expect(calls[0]?.args[0]).toBe(ctx.chat.jid)
    expect(ctx.pendingActions.peek(ctx.chat.jid, ctx.message.senderJid, ctx.now())?.messageId).toBe(
      'interactive-1',
    )
    expect(action.id).toBeDefined()
  })

  it('falls back to text when interactive messages are unavailable', async () => {
    const { ctx, whatsapp, replies } = createContextHarness({ command: pendingCommand })
    ctx.pendingActions.set(
      ctx.chat.jid,
      ctx.message.senderJid,
      { description: '/broadcast hi', execute: async () => 'sent' },
      ctx.now(),
    )
    whatsapp.sendInteractive = async () => {
      throw new Error('offline')
    }

    await pendingCommand.run(ctx)

    expect(replies[0]).toContain('Pending: /broadcast hi')
    expect(replies[0]).toContain('/confirm')
  })
})
