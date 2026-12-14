import type { Command } from '../types.js'

const USAGE = '/poll <question> | option1 | option2 [| ...]'
const MAX_OPTIONS = 10

export const pollCommand: Command = {
  name: 'poll',
  category: 'utility',
  description: 'Create a WhatsApp poll.',
  usage: USAGE,
  async run(ctx) {
    const input = ctx.args.join(' ').trim()
    if (!input) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const [questionPart, ...optionParts] = input.split('|')
    const question = questionPart?.trim() ?? ''
    const options = optionParts.map((option) => option.trim()).filter((option) => option.length > 0)

    if (!question || options.length < 2) {
      await ctx.reply(`A poll needs a question and at least 2 options.\nUsage: ${USAGE}`)
      return
    }
    if (options.length > MAX_OPTIONS) {
      await ctx.reply(`A poll can have at most ${MAX_OPTIONS} options (got ${options.length}).`)
      return
    }

    await ctx.whatsapp.sendPoll(ctx.chat.jid, question, options)
    const lines = [`📊 Poll sent: *${question}*`, ...options.map((option) => `• ${option}`)]
    await ctx.reply(lines.join('\n'))
  },
}
