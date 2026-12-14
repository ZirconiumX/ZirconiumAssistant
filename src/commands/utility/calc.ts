import { CalculationError, evaluateExpression, formatNumber } from '../../core/calculator.js'
import type { Command } from '../types.js'

const USAGE = '/calc <expression> (e.g. /calc (2 + 3) * 4)'

export const calcCommand: Command = {
  name: 'calc',
  aliases: ['math'],
  category: 'utility',
  description: 'Evaluate an arithmetic expression.',
  usage: USAGE,
  cooldown: 2,
  async run(ctx) {
    const expression = ctx.args.join(' ').trim()
    if (!expression) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    try {
      const result = evaluateExpression(expression)
      await ctx.reply(`${expression} = ${formatNumber(result)}`)
    } catch (error) {
      if (error instanceof CalculationError) {
        await ctx.reply(`Cannot calculate: ${error.message}`)
        return
      }
      throw error
    }
  },
}
