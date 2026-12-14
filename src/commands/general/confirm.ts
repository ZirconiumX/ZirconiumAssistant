import { AppError } from '../../core/errors.js'
import type { Command } from '../types.js'

export const confirmCommand: Command = {
  name: 'confirm',
  category: 'general',
  description: 'Run the action the AI asked you to confirm.',
  async run(ctx) {
    const action = ctx.pendingActions.take(ctx.chat.jid, ctx.message.senderJid, ctx.now())
    if (!action) {
      await ctx.reply('No pending action to confirm (it may have expired).')
      return
    }

    try {
      const result = await action.execute()
      await ctx.reply(`✅ ${action.description}\n${result}`.trim())
    } catch (error) {
      ctx.logger.error({ err: error }, 'pending action failed')
      const message =
        error instanceof AppError && error.userMessage ? error.userMessage : 'The pending action failed.'
      await ctx.reply(message)
    }
  },
}
