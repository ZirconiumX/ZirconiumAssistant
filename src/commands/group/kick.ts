import type { Command } from '../types.js'
import {
  displayJid,
  findParticipant,
  loadGroupInfo,
  requireBotAdmin,
  requireSenderAdmin,
  resolveTarget,
} from './utils.js'

export const kickCommand: Command = {
  name: 'kick',
  aliases: ['remove'],
  category: 'group',
  scope: ['group'],
  description: 'Remove a member from this group.',
  usage: '/kick <@user|number>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireBotAdmin(ctx, info))) return
    if (!(await requireSenderAdmin(ctx, info))) return

    const target = resolveTarget(ctx)
    if (!target) {
      await ctx.reply('Usage: /kick <@user|number>')
      return
    }
    if (ctx.whatsapp.getBotJids().includes(target)) {
      await ctx.reply("I can't remove myself.")
      return
    }
    const participant = findParticipant(info, target)
    if (!participant) {
      await ctx.reply(`@${displayJid(target)} is not in this group.`)
      return
    }
    if (participant.admin) {
      await ctx.reply(`@${displayJid(target)} is a group admin. Demote them first.`)
      return
    }

    await ctx.whatsapp.updateGroupParticipants(ctx.chat.jid, [target], 'remove')
    await ctx.reply(`Removed @${displayJid(target)}.`)
  },
}
