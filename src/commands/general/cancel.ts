import type { Command } from '../types.js'

export const cancelCommand: Command = {
  name: 'cancel',
  category: 'general',
  description: 'Cancel the action the AI asked you to confirm.',
  async run(ctx) {
    const action = ctx.pendingActions.take(ctx.chat.jid, ctx.message.senderJid, ctx.now())
    if (!action) {
      await ctx.reply('No pending action to cancel.')
      return
    }
    await ctx.reply(`Cancelled: ${action.description}`)
  },
}
