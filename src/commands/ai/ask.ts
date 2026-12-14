import type { Command } from '../types.js'

const USAGE = '/ask <question>'

export const askCommand: Command = {
  name: 'ask',
  category: 'ai',
  description: 'Ask the AI a question, with conversation memory and tools.',
  usage: USAGE,
  cooldown: 3,
  needsAi: true,
  async run(ctx) {
    if (!ctx.runAgent) {
      await ctx.reply('AI is not configured. Set OPENAI_API_KEY in the environment.')
      return
    }

    const question = ctx.args.join(' ').trim()
    if (!question) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const answer = await ctx.runAgent(question)
    await ctx.reply(answer)
  },
}
