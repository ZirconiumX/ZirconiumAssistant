import { parseDuration } from '../../core/duration.js'
import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

const USAGE = '/remind <duration> <text> (e.g. /remind 10m buy milk)'
const MIN_REMINDER_MS = 10_000
const MAX_REMINDER_MS = 30 * 24 * 60 * 60 * 1000

export const remindCommand: Command = {
  name: 'remind',
  aliases: ['reminder'],
  category: 'utility',
  description: 'Set a reminder for this chat.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const [durationToken, ...rest] = ctx.args
    const text = rest.join(' ').trim()

    if (!durationToken || !text) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const durationMs = parseDuration(durationToken)
    if (durationMs === null) {
      await ctx.reply(`Invalid duration "${durationToken}". Try 30s, 10m, 1h30m or 2d.`)
      return
    }
    if (durationMs < MIN_REMINDER_MS) {
      await ctx.reply('The reminder must be at least 10 seconds from now.')
      return
    }
    if (durationMs > MAX_REMINDER_MS) {
      await ctx.reply('The reminder can be at most 30 days from now.')
      return
    }

    ctx.db.reminders.create(ctx.message.chatJid, ctx.message.senderJid, text, ctx.now() + durationMs)
    await ctx.reply(`⏰ Reminder set for ${formatDuration(durationMs)} from now: ${text}`)
  },
}
