import type { Command } from '../types.js'
import { loadGroupInfo, requireBotAdmin, requireSenderAdmin } from './utils.js'

export const muteCommand: Command = {
  name: 'mute',
  aliases: ['close'],
  category: 'group',
  scope: ['group'],
  description: 'Restrict the group so only admins can send messages.',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    await ctx.whatsapp.updateGroupSetting(ctx.chat.jid, 'announcement')
    await ctx.reply('Group muted. Only admins can send messages now.')
  },
}
