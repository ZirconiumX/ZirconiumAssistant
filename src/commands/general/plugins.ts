import type { Command } from '../types.js'

export const pluginsCommand: Command = {
  name: 'plugins',
  category: 'general',
  description: 'List the commands available to you.',
  async run(ctx) {
    const prefix = ctx.config.commandPrefix
    const visible = ctx.registry
      .all()
      .filter((command) => command.permission !== 'owner' || ctx.isOwner)

    const lines = [`*Plugins (${visible.length})*`]
    for (const command of visible) {
      lines.push(`• ${prefix}${command.name}`)
    }
    if (visible.length === 0) lines.push('No commands available.')

    await ctx.reply(lines.join('\n'))
  },
}
