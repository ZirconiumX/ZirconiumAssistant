import type { Command } from '../types.js'

export const resetCommand: Command = {
  name: 'reset',
  category: 'ai',
  description: 'Clear the AI conversation memory for this chat.',
  cooldown: 5,
  risk: 'confirm',
  async run(ctx) {
    ctx.db.messages.deleteAll(ctx.chat.jid)
    ctx.db.summaries.delete(ctx.chat.jid)
    await ctx.reply('AI conversation memory cleared for this chat.')
  },
}
