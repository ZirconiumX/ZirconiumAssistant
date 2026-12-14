import type { Command } from '../types.js'

export const summaryCommand: Command = {
  name: 'summary',
  category: 'ai',
  description: 'Show the rolling summary of the AI conversation in this chat.',
  async run(ctx) {
    const summary = ctx.db.summaries.find(ctx.chat.jid)
    if (!summary) {
      await ctx.reply('No summary yet for this chat.')
      return
    }
    await ctx.reply(`*Conversation summary*\n${summary.summary}`)
  },
}
