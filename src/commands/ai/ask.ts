import { generateReply } from '../../ai/assistant.js'
import type { Command } from '../types.js'

const USAGE = '/ask <question>'

export const askCommand: Command = {
  name: 'ask',
  category: 'ai',
  description: 'Ask the AI a question, with conversation memory.',
  usage: USAGE,
  cooldown: 3,
  needsAi: true,
  async run(ctx) {
    if (!ctx.ai) {
      await ctx.reply('AI is not configured. Set OPENAI_API_KEY in the environment.')
      return
    }

    const question = ctx.args.join(' ').trim()
    if (!question) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const answer = await generateReply(
      {
        provider: ctx.ai,
        repos: ctx.db,
        config: ctx.config,
        logger: ctx.logger,
        now: ctx.now,
      },
      ctx.chat,
      ctx.message.senderJid,
      question,
    )
    await ctx.reply(answer)
  },
}
