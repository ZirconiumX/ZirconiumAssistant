import type { Command } from '../types.js'

const USAGE = '/8ball <question>'

/** Classic Magic 8-Ball answers. */
export const EIGHT_BALL_ANSWERS = [
  'It is certain.',
  'It is decidedly so.',
  'Without a doubt.',
  'Yes - definitely.',
  'You may rely on it.',
  'As I see it, yes.',
  'Most likely.',
  'Outlook good.',
  'Yes.',
  'Signs point to yes.',
  'Reply hazy, try again.',
  'Ask again later.',
  'Better not tell you now.',
  'Cannot predict now.',
  'Concentrate and ask again.',
  "Don't count on it.",
  'My reply is no.',
  'My sources say no.',
  'Outlook not so good.',
  'Very doubtful.',
] as const

function pickAnswer(): string {
  const index = Math.floor(Math.random() * EIGHT_BALL_ANSWERS.length)
  return EIGHT_BALL_ANSWERS[index] ?? EIGHT_BALL_ANSWERS[0]
}

export const eightBallCommand: Command = {
  name: '8ball',
  aliases: ['eightball', 'magic8'],
  category: 'utility',
  description: 'Ask the Magic 8-Ball a yes/no question.',
  usage: USAGE,
  cooldown: 2,
  async run(ctx) {
    const question = ctx.args.join(' ').trim()
    if (!question) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    await ctx.reply(`🎱 ${pickAnswer()}`)
  },
}
