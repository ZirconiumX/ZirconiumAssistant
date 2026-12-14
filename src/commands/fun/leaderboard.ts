import type { Command } from '../types.js'

const LIMIT = 10

export const leaderboardCommand: Command = {
  name: 'leaderboard',
  aliases: ['lb', 'top'],
  category: 'utility',
  description: 'Show the top XP earners in this chat.',
  cooldown: 3,
  async run(ctx) {
    const entries = ctx.db.xp.top(ctx.chat.jid, LIMIT)
    if (entries.length === 0) {
      await ctx.reply('🏆 *Leaderboard*\n\nNo XP in this chat yet. Start chatting to earn some!')
      return
    }

    const lines = entries.map((entry, index) => {
      const name = ctx.db.users.find(entry.userJid)?.name ?? entry.userJid
      return `${index + 1}. ${name} - ${entry.xp} XP`
    })

    await ctx.reply(`🏆 *Leaderboard*\n\n${lines.join('\n')}`)
  },
}
