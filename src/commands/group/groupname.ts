import type { Command } from '../types.js'
import { loadGroupInfo, requireBotAdmin, requireSenderAdmin } from './utils.js'

export const groupnameCommand: Command = {
  name: 'groupname',
  aliases: ['gname', 'setname'],
  category: 'group',
  scope: ['group'],
  description: 'Change the name of this group.',
  usage: '/groupname <name>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    const name = ctx.args.join(' ').trim()
    if (!name) {
      await ctx.reply('Usage: /groupname <name>')
      return
    }

    await ctx.whatsapp.updateGroupSubject(ctx.chat.jid, name)
    await ctx.reply(`Group name changed to *${name}*.`)
  },
}
