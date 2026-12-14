import type { Command } from '../types.js'
import { progressBar } from './ship.js'

export const rankCommand: Command = {
  name: 'rank',
  aliases: ['level'],
  category: 'utility',
  description: 'Show your XP and level in this chat.',
  cooldown: 2,
  async run(ctx) {
    const record = ctx.db.xp.get(ctx.chat.jid, ctx.message.senderJid)
    const xp = record?.xp ?? 0
    const level = Math.floor(xp / 100) + 1
    const progress = xp % 100

    await ctx.reply(
      `📊 *Rank*\nXP: *${xp}*\nLevel: *${level}*\nProgress: ${progressBar(progress, 100)} ${progress}/100`,
    )
  },
}
