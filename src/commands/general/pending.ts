import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

export const pendingCommand: Command = {
  name: 'pending',
  category: 'general',
  description: 'Show actions the AI is waiting for you to confirm.',
  async run(ctx) {
    const now = ctx.now()
    const actions = ctx.pendingActions.list(ctx.chat.jid, ctx.message.senderJid, now)
    if (actions.length === 0) {
      await ctx.reply('No pending actions.')
      return
    }
    await ctx.reply(
      actions
        .map(
          (action) =>
            `Pending: ${action.description}\nExpires in ${formatDuration(action.expiresAt - now)}.\nUse /confirm or /cancel.`,
        )
        .join('\n\n'),
    )
  },
}
