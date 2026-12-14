import { describe, expect, it } from 'vitest'
import { broadcastCommand } from '../../src/commands/owner/broadcast.js'
import { reloadCommand } from '../../src/commands/owner/reload.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/broadcast', () => {
  it('sends to every other chat and reports the result', async () => {
    const { ctx, sentTo, replies, db } = createContextHarness({
      command: broadcastCommand,
      args: ['hello', 'all'],
    })
    ctx.db.chats.getOrCreate('other@s.whatsapp.net', 'dm', ctx.now())

    await broadcastCommand.run(ctx)

    expect(sentTo).toEqual([{ jid: 'other@s.whatsapp.net', text: 'hello all' }])
    expect(replies[0]).toContain('1/1')
    db.close()
  })

  it('supports a dry run', async () => {
    const { ctx, sentTo, replies, db } = createContextHarness({
      command: broadcastCommand,
      args: ['hello'],
    })
    ctx.db.chats.getOrCreate('other@s.whatsapp.net', 'dm', ctx.now())
    ctx.flags = { dry: 'true' }

    await broadcastCommand.run(ctx)

    expect(sentTo).toEqual([])
    expect(replies[0]).toContain('Dry run')
    db.close()
  })

  it('reports when there is no other chat', async () => {
    const { ctx, replies } = createContextHarness({ command: broadcastCommand, args: ['hello'] })
    await broadcastCommand.run(ctx)
    expect(replies[0]).toContain('No other chats')
  })

  it('shows usage without text', async () => {
    const { ctx, replies } = createContextHarness({ command: broadcastCommand })
    await broadcastCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})

describe('/reload', () => {
  it('calls the reload hook', async () => {
    let calls = 0
    const { ctx, replies } = createContextHarness({
      command: reloadCommand,
      reload: async () => {
        calls += 1
      },
    })

    await reloadCommand.run(ctx)

    expect(calls).toBe(1)
    expect(replies[0]).toContain('Reconnecting')
  })

  it('explains when reload is unavailable', async () => {
    const { ctx, replies } = createContextHarness({ command: reloadCommand })
    await reloadCommand.run(ctx)
    expect(replies[0]).toContain('not available')
  })
})
