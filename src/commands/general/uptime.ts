import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

export const uptimeCommand: Command = {
  name: 'uptime',
  category: 'general',
  description: 'Show how long the bot has been running.',
  async run(ctx) {
    await ctx.reply(`Uptime: ${formatDuration(ctx.now() - ctx.bot.startedAt)}`)
  },
}
