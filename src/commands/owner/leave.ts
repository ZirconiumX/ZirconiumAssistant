import { isGroupJid } from '../../core/jid.js'
import type { Command } from '../types.js'

export const leaveCommand: Command = {
  name: 'leave',
  category: 'owner',
  permission: 'owner',
  description: 'Leave the current group.',
  scope: ['group'],
  risk: 'confirm',
  async run(ctx) {
    if (!ctx.message.isGroup && !isGroupJid(ctx.chat.jid)) {
      await ctx.reply('This command can only be used in a group.')
      return
    }

    await ctx.reply('Leaving the group...')
    await ctx.whatsapp.leaveGroup(ctx.chat.jid)
  },
}
