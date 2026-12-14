import { randomInt } from 'node:crypto'
import type { Command } from '../types.js'

const USAGE = '/dice [sides]'
const DEFAULT_SIDES = 6
const MAX_SIDES = 1000

function parseSides(token: string | undefined): number | null {
  if (token === undefined) return DEFAULT_SIDES
  if (!/^\d+$/.test(token)) return null
  const value = Number(token)
  return Number.isSafeInteger(value) ? value : null
}

export const diceCommand: Command = {
  name: 'dice',
  aliases: ['roll'],
  category: 'utility',
  description: 'Roll a die with the given number of sides.',
  usage: USAGE,
  async run(ctx) {
    const sides = parseSides(ctx.args[0])
    if (sides === null || sides < 2 || sides > MAX_SIDES) {
      await ctx.reply(`Usage: ${USAGE} (2-${MAX_SIDES} sides, default ${DEFAULT_SIDES})`)
      return
    }

    const roll = randomInt(1, sides + 1)
    await ctx.reply(`🎲 d${sides}: *${roll}*`)
  },
}
