import type { Command } from '../types.js'
import {
  argsAfterTarget,
  displayJid,
  loadGroupInfo,
  requireSenderAdmin,
  resolveTarget,
} from './utils.js'

const MAX_WARNINGS = 3

export const warnCommand: Command = {
  name: 'warn',
  aliases: ['w'],
  category: 'group',
  scope: ['group'],
  description: 'Give a member a warning.',
  usage: '/warn <@user|number> [reason]',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    if (!(await requireSenderAdmin(ctx, info))) return

    const target = resolveTarget(ctx)
    if (!target) {
      await ctx.reply('Usage: /warn <@user|number> [reason]')
      return
    }

    const reason = argsAfterTarget(ctx, target).join(' ').trim() || null
    ctx.db.warnings.add(ctx.chat.jid, target, reason, ctx.now())
    const count = ctx.db.warnings.count(ctx.chat.jid, target)

    const lines = [`⚠️ Warning ${count}/${MAX_WARNINGS} for @${displayJid(target)}`]
    if (reason) lines.push(`Reason: ${reason}`)
    if (count >= MAX_WARNINGS) lines.push('They reached the warning limit. Consider removing them.')
    await ctx.reply(lines.join('\n'))
  },
}
