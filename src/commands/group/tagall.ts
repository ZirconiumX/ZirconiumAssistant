import type { Command } from '../types.js'
import { loadGroupInfo, requireSenderAdmin } from './utils.js'

const MAX_MENTIONS = 50

export const tagallCommand: Command = {
  name: 'tagall',
  aliases: ['everyone'],
  category: 'group',
  scope: ['group'],
  description: 'Mention every member of this group.',
  usage: '/tagall [message]',
  cooldown: 10,
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    const message = ctx.args.join(' ').trim()
    const mentions = info.participants.slice(0, MAX_MENTIONS).map((participant) => participant.id)
    if (mentions.length === 0) {
      await ctx.reply('This group has no members to mention.')
      return
    }
    await ctx.whatsapp.sendTextWithMentions(ctx.chat.jid, message, mentions)
  },
}
