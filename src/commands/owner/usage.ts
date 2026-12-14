import { startOfDay } from '../../core/time.js'
import type { Command } from '../types.js'

const USAGE = '/usage [today|total]'

export const usageCommand: Command = {
  name: 'usage',
  category: 'owner',
  permission: 'owner',
  description: 'Show AI token usage today or in total.',
  usage: USAGE,
  async run(ctx) {
    const scope = (ctx.args[0] ?? 'today').toLowerCase()
    if (scope !== 'today' && scope !== 'total') {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const now = ctx.now()
    const since = scope === 'today' ? startOfDay(now) : 0
    const tokens = ctx.db.usage.totalSince(since)

    if (scope === 'today') {
      await ctx.reply(`AI tokens today: *${tokens}*`)
      return
    }
    await ctx.reply(`AI tokens in total: *${tokens}*`)
  },
}
