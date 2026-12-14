import type { Command } from '../types.js'
import {
  displayJid,
  findParticipant,
  loadGroupInfo,
  requireBotAdmin,
  requireSenderAdmin,
  resolveTarget,
} from './utils.js'

export const demoteCommand: Command = {
  name: 'demote',
  aliases: ['dem'],
  category: 'group',
  scope: ['group'],
  description: 'Demote a group admin to a regular member.',
  usage: '/demote <@user|number>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return
    if (!(await requireBotAdmin(ctx, info))) return

    const target = resolveTarget(ctx)
    if (!target) {
      await ctx.reply('Usage: /demote <@user|number>')
      return
    }
    if (!findParticipant(info, target)) {
      await ctx.reply(`@${displayJid(target)} is not in this group.`)
      return
    }
    if (!findParticipant(info, target)?.admin) {
      await ctx.reply(`@${displayJid(target)} is not a group admin.`)
      return
    }

    await ctx.whatsapp.updateGroupParticipants(ctx.chat.jid, [target], 'demote')
    await ctx.reply(`Demoted @${displayJid(target)} to member.`)
  },
}
