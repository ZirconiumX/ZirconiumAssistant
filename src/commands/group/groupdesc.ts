import type { Command } from '../types.js'
import { loadGroupInfo, requireBotAdmin, requireSenderAdmin } from './utils.js'

export const groupdescCommand: Command = {
  name: 'groupdesc',
  aliases: ['gdesc', 'setdesc'],
  category: 'group',
  scope: ['group'],
  description: 'Change the description of this group.',
  usage: '/groupdesc <text>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    const description = ctx.args.join(' ').trim()
    if (!description) {
      await ctx.reply('Usage: /groupdesc <text>')
      return
    }

    await ctx.whatsapp.updateGroupDescription(ctx.chat.jid, description)
    await ctx.reply('Group description updated.')
  },
}
