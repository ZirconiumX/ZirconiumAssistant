import type { Command } from '../types.js'

const DEFAULT_LIMIT = 20
const USAGE = '/users [limit]'

function parseLimit(raw: string | undefined): number | undefined {
  if (raw === undefined) return DEFAULT_LIMIT
  if (!/^\d+$/.test(raw)) return undefined
  const value = Number.parseInt(raw, 10)
  return value > 0 ? value : undefined
}

export const usersCommand: Command = {
  name: 'users',
  category: 'owner',
  permission: 'owner',
  description: 'List users the bot has seen.',
  usage: USAGE,
  async run(ctx) {
    const limit = parseLimit(ctx.args[0])
    if (limit === undefined) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const users = ctx.db.users.listAll(limit)
    if (users.length === 0) {
      await ctx.reply('No users recorded yet.')
      return
    }

    const lines = [`*Users* (showing ${users.length})`]
    for (const user of users) {
      lines.push(`- ${user.jid}${user.name ? ` - ${user.name}` : ''}`)
    }
    await ctx.reply(lines.join('\n'))
  },
}
