import type { Command } from '../types.js'
import { hashString } from './ship.js'

const USAGE = '/rate <text>'

/** Deterministic rating from 0 to 10. */
export function rateScore(text: string): number {
  return hashString(text.trim().toLowerCase()) % 11
}

export const rateCommand: Command = {
  name: 'rate',
  aliases: ['rating'],
  category: 'utility',
  description: 'Rate anything from 0 to 10.',
  usage: USAGE,
  cooldown: 2,
  async run(ctx) {
    const text = ctx.args.join(' ').trim()
    if (!text) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    await ctx.reply(`⭐ I rate _"${text}"_ *${rateScore(text)}/10*.`)
  },
}
