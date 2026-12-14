import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

export const pingCommand: Command = {
  name: 'ping',
  category: 'general',
  description: 'Check bot latency and uptime.',
  async run(ctx) {
    const now = ctx.now()
    const latency = Math.max(0, now - ctx.message.receivedAt)
    const uptime = formatDuration(now - ctx.bot.startedAt)
    await ctx.reply(`Pong! ${latency} ms - uptime ${uptime}`)
  },
}
