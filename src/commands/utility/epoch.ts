import type { Command } from '../types.js'

const USAGE = '/epoch [value]'
const SECONDS_LIMIT = 1e12

export const epochCommand: Command = {
  name: 'epoch',
  aliases: ['timestamp'],
  category: 'utility',
  description: 'Convert an epoch value to a date, or show the current epoch.',
  usage: USAGE,
  async run(ctx) {
    const token = ctx.args[0]
    const now = ctx.now()

    if (token === undefined) {
      await ctx.reply(`Now: *${Math.floor(now / 1000)}* s (${now} ms)`)
      return
    }

    if (!/^-?\d+(\.\d+)?$/.test(token)) {
      await ctx.reply(`Usage: ${USAGE} (numeric epoch seconds or milliseconds)`)
      return
    }

    const value = Number(token)
    if (!Number.isFinite(value)) {
      await ctx.reply(`Usage: ${USAGE} (numeric epoch seconds or milliseconds)`)
      return
    }

    // Values below 1e12 are treated as seconds, otherwise milliseconds.
    const ms = value < SECONDS_LIMIT ? value * 1000 : value
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) {
      await ctx.reply('That epoch value is out of range.')
      return
    }

    await ctx.reply(`*${value}* → ${date.toISOString()} (${ms} ms)`)
  },
}
