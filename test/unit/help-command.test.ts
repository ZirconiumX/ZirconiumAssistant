import { describe, expect, it } from 'vitest'
import { helpCommand } from '../../src/commands/general/help.js'
import { createContextHarness, makeCommand } from '../fixtures/context.js'

const ping = makeCommand({
  name: 'ping',
  aliases: ['p'],
  description: 'Check latency.',
  usage: '/ping',
})
const ownerCommand = makeCommand({ name: 'secret', category: 'owner', permission: 'owner' })

describe('/help', () => {
  it('lists commands and hides owner commands from regular users', async () => {
    const { ctx, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ping, ownerCommand],
      isOwner: false,
    })

    await helpCommand.run(ctx)

    expect(replies[0]).toContain('/ping')
    expect(replies[0]).not.toContain('/secret')
  })

  it('shows owner commands to owners', async () => {
    const { ctx, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ping, ownerCommand],
      isOwner: true,
    })

    await helpCommand.run(ctx)
    expect(replies[0]).toContain('/secret')
  })

  it('shows details for a specific command', async () => {
    const { ctx, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ping],
      args: ['ping'],
    })

    await helpCommand.run(ctx)
    expect(replies[0]).toContain('Check latency.')
    expect(replies[0]).toContain('Usage: /ping')
    expect(replies[0]).toContain('Aliases: /p')
  })

  it('rejects unknown commands', async () => {
    const { ctx, replies } = createContextHarness({ command: helpCommand, args: ['nope'] })
    await helpCommand.run(ctx)
    expect(replies[0]).toContain('Unknown command')
  })

  it('hides owner command details from regular users', async () => {
    const { ctx, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ownerCommand],
      args: ['secret'],
      isOwner: false,
    })

    await helpCommand.run(ctx)
    expect(replies[0]).toContain('Unknown command')
  })

  it('lists one category', async () => {
    const { ctx, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ping, ownerCommand],
      args: ['general'],
    })

    await helpCommand.run(ctx)
    expect(replies[0]).toContain('/ping')
    expect(replies[0]).not.toContain('/secret')
  })

  it('offers category buttons when interactive replies are supported', async () => {
    const { ctx, interactive, replies } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ping, ownerCommand],
      isOwner: false,
      replyInteractive: async () => 'HELP-MENU',
    })

    await helpCommand.run(ctx)

    expect(replies).toEqual([])
    expect(interactive[0]?.buttons).toEqual([{ id: 'help:general', text: 'General' }])
  })

  it('includes the owner category for owners', async () => {
    const { ctx, interactive } = createContextHarness({
      command: helpCommand,
      commands: [helpCommand, ownerCommand],
      isOwner: true,
      replyInteractive: async () => 'HELP-MENU',
    })

    await helpCommand.run(ctx)

    expect(interactive[0]?.buttons.map((button) => button.id)).toContain('help:owner')
  })
})
