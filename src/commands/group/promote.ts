import type { Command } from '../types.js'
import {
  displayJid,
  findParticipant,
  loadGroupInfo,
  requireBotAdmin,
  resolveTarget,
} from './utils.js'

export const promoteCommand: Command = {
  name: 'promote',
  aliases: ['prom'],
  category: 'group',
  scope: ['group'],
  description: 'Promote a member to group admin.',
  usage: '/promote <@user|number>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireBotAdmin(ctx, info))) return

    const target = resolveTarget(ctx)
    if (!target) {
      await ctx.reply('Usage: /promote <@user|number>')
      return
    }
    if (!findParticipant(info, target)) {
      await ctx.reply(`@${displayJid(target)} is not in this group.`)
      return
    }

    await ctx.whatsapp.updateGroupParticipants(ctx.chat.jid, [target], 'promote')
    await ctx.reply(`Promoted @${displayJid(target)} to admin.`)
  },
}
