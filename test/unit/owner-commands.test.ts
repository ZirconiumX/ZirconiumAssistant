import { describe, expect, it } from 'vitest'
import { aiCommand } from '../../src/commands/owner/ai.js'
import { personaCommand } from '../../src/commands/owner/persona.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/ai', () => {
  it('toggles AI mode for the chat', async () => {
    const { ctx, replies } = createContextHarness({ command: aiCommand, isOwner: true, args: ['on'] })

    await aiCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.aiMode).toBe(true)
    expect(replies[0]).toContain('ON')

    ctx.args = ['off']
    await aiCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.aiMode).toBe(false)
    expect(replies[1]).toContain('OFF')
  })

  it('reports the current state by default', async () => {
    const { ctx, replies } = createContextHarness({ command: aiCommand, isOwner: true })
    await aiCommand.run(ctx)
    expect(replies[0]).toContain('OFF')
  })

  it('explains invalid actions', async () => {
    const { ctx, replies } = createContextHarness({ command: aiCommand, isOwner: true, args: ['maybe'] })
    await aiCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})

describe('/persona', () => {
  it('creates, lists and assigns personas', async () => {
    const { ctx, replies } = createContextHarness({
      command: personaCommand,
      isOwner: true,
      args: ['create', 'tutor', 'You', 'are', 'a', 'tutor.'],
    })

    await personaCommand.run(ctx)
    const tutor = ctx.db.personas.findByName('tutor')
    expect(tutor?.systemPrompt).toBe('You are a tutor.')
    expect(replies[0]).toContain('created')

    ctx.args = ['set', 'tutor']
    await personaCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.personaId).toBe(tutor?.id)

    ctx.args = ['list']
    await personaCommand.run(ctx)
    expect(replies.at(-1)).toContain('tutor')
  })

  it('rejects duplicate persona names', async () => {
    const { ctx, replies } = createContextHarness({
      command: personaCommand,
      isOwner: true,
      args: ['create', 'tutor', 'First prompt'],
    })
    await personaCommand.run(ctx)

    ctx.args = ['create', 'tutor', 'Second prompt']
    await personaCommand.run(ctx)
    expect(replies[1]).toContain('already exists')
    expect(ctx.db.personas.list()).toHaveLength(1)
  })

  it('rejects invalid persona names', async () => {
    const { ctx, replies } = createContextHarness({
      command: personaCommand,
      isOwner: true,
      args: ['create', 'Bad Name', 'Prompt'],
    })
    await personaCommand.run(ctx)
    expect(replies[0]).toContain('lowercase')
  })

  it('clears the chat persona', async () => {
    const { ctx } = createContextHarness({
      command: personaCommand,
      isOwner: true,
      args: ['create', 'tutor', 'Prompt'],
    })
    await personaCommand.run(ctx)
    ctx.args = ['set', 'tutor']
    await personaCommand.run(ctx)

    ctx.args = ['clear']
    await personaCommand.run(ctx)
    expect(ctx.db.chats.find(ctx.chat.jid)?.personaId).toBeNull()
  })
})
