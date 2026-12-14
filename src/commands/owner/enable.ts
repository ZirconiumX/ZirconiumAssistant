import type { Command } from '../types.js'

const USAGE = '/enable <command>'

export const enableCommand: Command = {
  name: 'enable',
  category: 'owner',
  permission: 'owner',
  description: 'Enable a disabled command.',
  usage: USAGE,
  async run(ctx) {
    const requested = ctx.args[0]?.trim().replace(/^\//, '')
    if (!requested) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const command = ctx.registry.resolve(requested)
    if (!command) {
      await ctx.reply(`Unknown command: /${requested}`)
      return
    }

    ctx.db.commandState.setEnabled(command.name, true, ctx.now())
    await ctx.reply(`Command /${command.name} enabled.`)
  },
}
