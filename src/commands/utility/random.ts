import type { Command } from '../types.js'

const USAGE = '/random [min] [max]'
const DEFAULT_MIN = 1
const DEFAULT_MAX = 100

function parseInteger(token: string | undefined): number | null {
  if (token === undefined || !/^-?\d+$/.test(token)) return null
  const value = Number(token)
  return Number.isSafeInteger(value) ? value : null
}

export const randomCommand: Command = {
  name: 'random',
  aliases: ['rand'],
  category: 'utility',
  description: 'Pick a random integer in a range.',
  usage: USAGE,
  async run(ctx) {
    const min = ctx.args[0] === undefined ? DEFAULT_MIN : parseInteger(ctx.args[0])
    const max = ctx.args[1] === undefined ? DEFAULT_MAX : parseInteger(ctx.args[1])

    if (min === null || max === null) {
      await ctx.reply(`Usage: ${USAGE} (integers only)`)
      return
    }
    if (min > max) {
      await ctx.reply(`Invalid range: min (${min}) must be less than or equal to max (${max}).`)
      return
    }

    const span = max - min + 1
    if (!Number.isSafeInteger(span)) {
      await ctx.reply('The range is too large.')
      return
    }

    const value = min + Math.floor(Math.random() * span)
    await ctx.reply(`Random: *${value}* (${min}-${max})`)
  },
}
