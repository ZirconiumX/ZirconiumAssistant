import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

export const statusCommand: Command = {
  name: 'status',
  category: 'general',
  description: 'Show bot status and statistics.',
  async run(ctx) {
    const now = ctx.now()
    const lines = [
      `*${ctx.bot.name}* v${ctx.bot.version}`,
      `Uptime: ${formatDuration(now - ctx.bot.startedAt)}`,
      `Chats: ${ctx.db.chats.count()}`,
      `Users: ${ctx.db.users.count()}`,
      `Prefix: ${ctx.config.commandPrefix}`,
      `Environment: ${ctx.config.nodeEnv}`,
    ]
    await ctx.reply(lines.join('\n'))
  },
}
