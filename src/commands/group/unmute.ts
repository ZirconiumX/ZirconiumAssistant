import type { Command } from '../types.js'
import { loadGroupInfo, requireBotAdmin, requireSenderAdmin } from './utils.js'

export const unmuteCommand: Command = {
  name: 'unmute',
  aliases: ['open'],
  category: 'group',
  scope: ['group'],
  description: 'Allow every member to send messages again.',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    await ctx.whatsapp.updateGroupSetting(ctx.chat.jid, 'not_announcement')
    await ctx.reply('Group unmuted. Everyone can send messages again.')
  },
}
