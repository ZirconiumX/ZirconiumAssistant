import { randomInt } from 'node:crypto'
import type { Command } from '../types.js'

export const coinflipCommand: Command = {
  name: 'coinflip',
  aliases: ['flip'],
  category: 'utility',
  description: 'Flip a coin.',
  async run(ctx) {
    const result = randomInt(2) === 0 ? 'Heads' : 'Tails'
    await ctx.reply(`🪙 *${result}*`)
  },
}
