import type { Command } from '../types.js'
import { displayJid, resolveTarget } from './utils.js'

export const warningsCommand: Command = {
  name: 'warnings',
  aliases: ['warns'],
  category: 'group',
  scope: ['group'],
  description: 'List the warnings of a member.',
  usage: '/warnings [@user|number]',
  async run(ctx) {
    const target = resolveTarget(ctx) || ctx.message.senderJid
    const records = ctx.db.warnings.list(ctx.chat.jid, target)

    if (records.length === 0) {
      await ctx.reply(`@${displayJid(target)} has no warnings.`)
      return
    }

    const lines = [`*Warnings for @${displayJid(target)}* (${records.length})`]
    for (const [index, record] of records.entries()) {
      lines.push(`${index + 1}. ${record.reason ?? 'No reason given'}`)
    }
    await ctx.reply(lines.join('\n'))
  },
}
