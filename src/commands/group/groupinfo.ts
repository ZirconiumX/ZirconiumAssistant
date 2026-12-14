import type { Command } from '../types.js'
import { isBotAdmin, loadGroupInfo } from './utils.js'

export const groupinfoCommand: Command = {
  name: 'groupinfo',
  aliases: ['ginfo'],
  category: 'group',
  scope: ['group'],
  description: 'Show information about this group.',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    const botAdmin = isBotAdmin(info, ctx.whatsapp.getBotJids())
    const adminCount = info.participants.filter((participant) => participant.admin).length
    const lines = [
      `*${info.subject}*`,
      `Members: ${info.participants.length} (${adminCount} admin${adminCount === 1 ? '' : 's'})`,
      `Announce mode: ${info.announce ? 'on - only admins can send' : 'off'}`,
      `Bot is admin: ${botAdmin ? 'yes' : 'no'}`,
    ]
    if (info.description) lines.push('', info.description)
    await ctx.reply(lines.join('\n'))
  },
}
