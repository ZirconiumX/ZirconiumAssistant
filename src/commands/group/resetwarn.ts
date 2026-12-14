import type { Command } from '../types.js'
import {
  displayJid,
  loadGroupInfo,
  requireSenderAdmin,
  resolveTarget,
} from './utils.js'

export const resetwarnCommand: Command = {
  name: 'resetwarn',
  aliases: ['clearwarn'],
  category: 'group',
  scope: ['group'],
  description: 'Clear all warnings of a member.',
  usage: '/resetwarn <@user|number>',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return

    const target = resolveTarget(ctx)
    if (!target) {
      await ctx.reply('Usage: /resetwarn <@user|number>')
      return
    }

    const removed = ctx.db.warnings.reset(ctx.chat.jid, target)
    await ctx.reply(`Cleared ${removed} warning${removed === 1 ? '' : 's'} for @${displayJid(target)}.`)
  },
}
