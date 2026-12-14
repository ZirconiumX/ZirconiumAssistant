import type { Command } from '../types.js'

const USAGE = '/time [timezone]'

export const timeCommand: Command = {
  name: 'time',
  aliases: ['clock'],
  category: 'utility',
  description: 'Show the current time, optionally in a timezone.',
  usage: USAGE,
  async run(ctx) {
    const now = ctx.now()
    const timezone = ctx.args[0]

    if (!timezone) {
      await ctx.reply(`🕒 ${new Date(now).toISOString()}`)
      return
    }

    try {
      const formatted = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        dateStyle: 'full',
        timeStyle: 'long',
      }).format(now)
      await ctx.reply(`🕒 ${formatted} (${timezone})`)
    } catch {
      await ctx.reply(`Invalid timezone "${timezone}". Use an IANA name such as Europe/Berlin.`)
    }
  },
}
