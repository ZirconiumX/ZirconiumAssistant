import type { Command } from '../types.js'

export const clearPendingCommand: Command = {
  name: 'clearpending',
  category: 'general',
  description: 'Discard actions the AI is waiting for you to confirm.',
  async run(ctx) {
    const [action] = ctx.pendingActions.list(ctx.chat.jid, ctx.message.senderJid, ctx.now())
    if (!action) {
      await ctx.reply('No pending actions to clear.')
      return
    }
    ctx.pendingActions.clear(ctx.chat.jid, ctx.message.senderJid)
    await ctx.reply(`Cleared pending action: ${action.description}`)
  },
}
