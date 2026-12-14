import type { Command, CommandCategory } from '../types.js'

const CATEGORY_ORDER: CommandCategory[] = ['general', 'utility', 'group', 'ai', 'owner']

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  general: 'General',
  utility: 'Utility',
  group: 'Group',
  ai: 'AI',
  owner: 'Owner',
}

export const helpCommand: Command = {
  name: 'help',
  aliases: ['menu', 'commands'],
  category: 'general',
  description: 'List available commands or show details for one command.',
  usage: '/help [command]',
  async run(ctx) {
    const requested = ctx.args[0]

    if (requested) {
      const name = requested.replace(/^\//, '')
      const command = ctx.registry.resolve(name)
      const hidden = command?.permission === 'owner' && !ctx.isOwner
      if (!command || hidden) {
        await ctx.reply(`Unknown command: /${name}. Send /help to see all commands.`)
        return
      }

      const lines = [`*/${command.name}*`, command.description]
      if (command.usage) lines.push(`Usage: ${command.usage}`)
      if (command.aliases?.length) {
        lines.push(`Aliases: ${command.aliases.map((alias) => `/${alias}`).join(', ')}`)
      }
      lines.push(`Category: ${CATEGORY_LABELS[command.category]}`)
      await ctx.reply(lines.join('\n'))
      return
    }

    const lines: string[] = [`*${ctx.bot.name}* v${ctx.bot.version}`, `Prefix: ${ctx.config.commandPrefix}`, '']

    for (const category of CATEGORY_ORDER) {
      const commands = ctx.registry
        .byCategory(category)
        .filter((command) => command.permission !== 'owner' || ctx.isOwner)
      if (commands.length === 0) continue
      lines.push(`*${CATEGORY_LABELS[category]}*`)
      for (const command of commands) {
        lines.push(`${ctx.config.commandPrefix}${command.name} - ${command.description}`)
      }
      lines.push('')
    }

    lines.push(`Send ${ctx.config.commandPrefix}help <command> for details.`)
    await ctx.reply(lines.join('\n').trimEnd())
  },
}
