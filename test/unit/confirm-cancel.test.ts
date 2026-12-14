import { describe, expect, it } from 'vitest'
import { cancelCommand } from '../../src/commands/general/cancel.js'
import { confirmCommand } from '../../src/commands/general/confirm.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/confirm and /cancel', () => {
  it('executes the pending action', async () => {
    const { ctx, replies } = createContextHarness({ command: confirmCommand })
    ctx.pendingActions.set(
      ctx.chat.jid,
      ctx.message.senderJid,
      { description: '/broadcast hi', execute: async () => 'sent to 3 chats' },
      ctx.now(),
    )

    await confirmCommand.run(ctx)

    expect(replies[0]).toContain('sent to 3 chats')
    expect(ctx.pendingActions.peek(ctx.chat.jid, ctx.message.senderJid, ctx.now())).toBeUndefined()
  })

  it('cancels without executing', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelCommand })
    let executed = false
    ctx.pendingActions.set(
      ctx.chat.jid,
      ctx.message.senderJid,
      {
        description: '/broadcast hi',
        execute: async () => {
          executed = true
          return 'sent'
        },
      },
      ctx.now(),
    )

    await cancelCommand.run(ctx)

    expect(executed).toBe(false)
    expect(replies[0]).toContain('Cancelled')
    expect(ctx.pendingActions.peek(ctx.chat.jid, ctx.message.senderJid, ctx.now())).toBeUndefined()
  })

  it('reports when there is nothing pending', async () => {
    const { ctx, replies } = createContextHarness({ command: confirmCommand })
    await confirmCommand.run(ctx)
    expect(replies[0]).toContain('No pending action')
  })

  it('does not run expired actions', async () => {
    const { ctx, replies, clock } = createContextHarness({ command: confirmCommand })
    ctx.pendingActions.set(
      ctx.chat.jid,
      ctx.message.senderJid,
      { description: 'old action', execute: async () => 'done' },
      ctx.now(),
    )
    clock.advance(6 * 60 * 1000)

    await confirmCommand.run(ctx)

    expect(replies[0]).toContain('No pending action')
  })
})
