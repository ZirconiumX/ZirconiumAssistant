import type { Command } from '../types.js'

const USAGE = '/disable <command>'

export const disableCommand: Command = {
  name: 'disable',
  category: 'owner',
  permission: 'owner',
  description: 'Disable a command at runtime.',
  usage: USAGE,
  risk: 'confirm',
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

    ctx.db.commandState.setEnabled(command.name, false, ctx.now())
    await ctx.reply(`Command /${command.name} disabled.`)
  },
}
