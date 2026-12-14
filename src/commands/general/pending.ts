import { pendingActionButtons } from '../../ai/interactive-actions.js'
import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

const FOOTER = 'Reply /confirm or /cancel if the buttons do not work.'

export const pendingCommand: Command = {
  name: 'pending',
  category: 'general',
  description: 'Show actions the AI is waiting for you to confirm.',
  async run(ctx) {
    const now = ctx.now()
    const actions = ctx.pendingActions.list(ctx.chat.jid, ctx.message.senderJid, now)
    const action = actions[0]
    if (!action) {
      await ctx.reply('No pending actions.')
      return
    }

    const text = [
      `Pending: ${action.description}`,
      `Expires in ${formatDuration(action.expiresAt - now)}.`,
      'Use /confirm or /cancel.',
    ].join('\n')

    try {
      const messageId = await ctx.whatsapp.sendInteractive(ctx.chat.jid, {
        body: text,
        footer: FOOTER,
        buttons: pendingActionButtons(action),
      })
      ctx.pendingActions.attachMessageId(ctx.chat.jid, ctx.message.senderJid, action.id, messageId)
      return
    } catch (error) {
      ctx.logger.warn({ err: error }, 'failed to send interactive pending message')
    }

    await ctx.reply(text)
  },
}
