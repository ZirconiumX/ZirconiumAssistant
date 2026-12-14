import { describe, expect, it } from 'vitest'
import { askCommand } from '../../src/commands/ai/ask.js'
import { resetCommand } from '../../src/commands/ai/reset.js'
import { summaryCommand } from '../../src/commands/ai/summary.js'
import { modelCommand } from '../../src/commands/owner/model.js'
import { statsCommand } from '../../src/commands/owner/stats.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/ask', () => {
  it('passes the question to the agent and replies with its answer', async () => {
    const prompts: string[] = []
    const { ctx, replies } = createContextHarness({
      command: askCommand,
      args: ['what', 'is', '2+2?'],
      runAgent: async (prompt) => {
        prompts.push(prompt)
        return 'The answer is 4.'
      },
    })

    await askCommand.run(ctx)

    expect(prompts).toEqual(['what is 2+2?'])
    expect(replies[0]).toBe('The answer is 4.')
  })

  it('explains when AI is not configured', async () => {
    const { ctx, replies } = createContextHarness({ command: askCommand, args: ['hello'] })
    await askCommand.run(ctx)
    expect(replies[0]).toContain('not configured')
  })

  it('shows usage without a question', async () => {
    const { ctx, replies } = createContextHarness({
      command: askCommand,
      runAgent: async () => 'answer',
    })
    await askCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })

  it('offers confirm/cancel buttons when the agent leaves an action pending', async () => {
    const { ctx, interactive, replies } = createContextHarness({
      command: askCommand,
      args: ['broadcast', 'hi'],
      replyInteractive: async () => 'BOT-MSG',
    })
    ctx.runAgent = async () => {
      ctx.pendingActions.set(
        ctx.chat.jid,
        ctx.message.senderJid,
        { description: '/broadcast hi', execute: async () => 'sent' },
        ctx.now(),
      )
      return 'Action /broadcast hi needs confirmation.'
    }

    await askCommand.run(ctx)

    expect(replies).toEqual([])
    expect(interactive).toHaveLength(1)
    expect(interactive[0]?.body).toContain('needs confirmation')
    expect(interactive[0]?.buttons.map((button) => button.text)).toEqual(['Confirm', 'Cancel'])
    expect(
      ctx.pendingActions.peek(ctx.chat.jid, ctx.message.senderJid, ctx.now())?.messageId,
    ).toBe('BOT-MSG')
  })
})

describe('/summary', () => {
  it('reports when there is no summary and shows one when present', async () => {
    const { ctx, replies } = createContextHarness({ command: summaryCommand })

    await summaryCommand.run(ctx)
    expect(replies[0]).toContain('No summary')

    ctx.db.summaries.upsert(ctx.chat.jid, 'Earlier: talked about cats.', null, ctx.now())
    await summaryCommand.run(ctx)
    expect(replies[1]).toContain('cats')
  })
})

describe('/reset', () => {
  it('clears messages and summary for the chat', async () => {
    const { ctx, replies } = createContextHarness({ command: resetCommand })
    ctx.db.summaries.upsert(ctx.chat.jid, 'Earlier context.', null, ctx.now())
    ctx.db.messages.add('m1', ctx.chat.jid, 'user', 'hi', 1, ctx.now())

    await resetCommand.run(ctx)

    expect(ctx.db.summaries.find(ctx.chat.jid)).toBeUndefined()
    expect(ctx.db.messages.list(ctx.chat.jid)).toEqual([])
    expect(replies[0]).toContain('cleared')
  })
})

describe('/model', () => {
  it('shows, sets and clears the chat model', async () => {
    const { ctx, replies } = createContextHarness({ command: modelCommand })

    await modelCommand.run(ctx)
    expect(replies[0]).toContain('gpt-4o-mini')

    ctx.args = ['gpt-5']
    await modelCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.model).toBe('gpt-5')

    ctx.args = ['clear']
    await modelCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.model).toBeNull()
  })
})

describe('/stats', () => {
  it('reports usage for the current day', async () => {
    const { ctx, replies, chat } = createContextHarness({ command: statsCommand })
    ctx.db.usage.record(chat.jid, 'u@s.whatsapp.net', 'm', 10, 5, ctx.now())

    await statsCommand.run(ctx)

    expect(replies[0]).toContain('AI tokens today: 15')
  })
})
