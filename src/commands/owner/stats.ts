import type { Command } from '../types.js'
import { formatDuration } from '../../core/text.js'
import { startOfDay } from '../../core/time.js'

export const statsCommand: Command = {
  name: 'stats',
  category: 'owner',
  permission: 'owner',
  description: 'Show usage statistics.',
  async run(ctx) {
    const now = ctx.now()
    const lines = [
      `*${ctx.bot.name}* v${ctx.bot.version}`,
      `Uptime: ${formatDuration(now - ctx.bot.startedAt)}`,
      `Chats: ${ctx.db.chats.count()}`,
      `Users: ${ctx.db.users.count()}`,
      `Pending reminders: ${ctx.db.reminders.countPending()}`,
      `AI tokens today: ${ctx.db.usage.totalSince(startOfDay(now))}`,
    ]
    await ctx.reply(lines.join('\n'))
  },
}
