import type { Command } from '../types.js'

export const aboutCommand: Command = {
  name: 'about',
  aliases: ['info'],
  category: 'general',
  description: 'Show information about this bot.',
  async run(ctx) {
    await ctx.reply(
      [
        `*${ctx.bot.name}* v${ctx.bot.version}`,
        'Command-first WhatsApp assistant with optional AI support.',
        'Repo: https://github.com/ZirconiumX/ZirconiumAssistant',
      ].join('\n'),
    )
  },
}
