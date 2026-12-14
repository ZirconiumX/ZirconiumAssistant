import { normalizeJid } from '../../core/jid.js'
import type { Command } from '../types.js'
import { displayJid, loadGroupInfo, requireBotAdmin, requireSenderAdmin } from './utils.js'

export const addmemberCommand: Command = {
  name: 'addmember',
  aliases: ['add'],
  category: 'group',
  scope: ['group'],
  description: 'Add a number to this group.',
  usage: '/addmember <number>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    const target = normalizeJid(ctx.args[0] ?? '')
    if (!target) {
      await ctx.reply('Usage: /addmember <number>')
      return
    }
    if (info.participants.some((participant) => participant.id === target)) {
      await ctx.reply(`@${displayJid(target)} is already in this group.`)
      return
    }

    await ctx.whatsapp.updateGroupParticipants(ctx.chat.jid, [target], 'add')
    await ctx.reply(`Added @${displayJid(target)}.`)
  },
}
