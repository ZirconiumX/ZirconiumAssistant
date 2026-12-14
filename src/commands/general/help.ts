import type { Command, CommandCategory, CommandContext } from '../types.js'

const CATEGORY_ORDER: CommandCategory[] = ['general', 'utility', 'group', 'ai', 'owner']

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  general: 'General',
  utility: 'Utility',
  group: 'Group',
  ai: 'AI',
  owner: 'Owner',
}

function isCategory(value: string): value is CommandCategory {
  return (CATEGORY_ORDER as string[]).includes(value)
}

/** Commands of a category the sender is allowed to see. */
function visibleCommands(ctx: CommandContext, category: CommandCategory): Command[] {
  return ctx.registry
    .byCategory(category)
    .filter((command) => command.permission !== 'owner' || ctx.isOwner)
}

function categoryLines(ctx: CommandContext, category: CommandCategory): string[] {
  const commands = visibleCommands(ctx, category)
  if (commands.length === 0) return []
  const lines = [`*${CATEGORY_LABELS[category]}*`]
  for (const command of commands) {
    lines.push(`${ctx.config.commandPrefix}${command.name} - ${command.description}`)
  }
  return lines
}

export const helpCommand: Command = {
  name: 'help',
  aliases: ['menu', 'commands'],
  category: 'general',
  description: 'List available commands or show details for one command.',
  usage: '/help [command|category]',
  async run(ctx) {
    const requested = ctx.args[0]

    if (requested) {
      const name = requested.replace(/^\//, '').toLowerCase()

      if (isCategory(name)) {
        const lines = categoryLines(ctx, name)
        await ctx.reply(
          lines.length > 0
            ? lines.join('\n')
            : `No commands available in *${CATEGORY_LABELS[name]}*.`,
        )
        return
      }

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

    const categories = CATEGORY_ORDER.filter((category) => visibleCommands(ctx, category).length > 0)

    if (ctx.replyInteractive && categories.length > 0) {
      await ctx.replyInteractive({
        body: [
          `*${ctx.bot.name}* v${ctx.bot.version}`,
          `Prefix: ${ctx.config.commandPrefix}`,
          `Choose a category, or send ${ctx.config.commandPrefix}help <command>.`,
        ].join('\n'),
        footer: 'Reply with a category name if the buttons do not work.',
        buttons: categories.map((category) => ({
          id: `help:${category}`,
          text: CATEGORY_LABELS[category],
        })),
      })
      return
    }

    const lines: string[] = [`*${ctx.bot.name}* v${ctx.bot.version}`, `Prefix: ${ctx.config.commandPrefix}`, '']

    for (const category of CATEGORY_ORDER) {
      const categoryText = categoryLines(ctx, category)
      if (categoryText.length === 0) continue
      lines.push(...categoryText, '')
    }

    lines.push(`Send ${ctx.config.commandPrefix}help <command> for details.`)
    await ctx.reply(lines.join('\n').trimEnd())
  },
}
