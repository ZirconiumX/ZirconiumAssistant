import type { Command } from '../types.js'

const DEFAULT_LIMIT = 20
const USAGE = '/chats [limit]'

function parseLimit(raw: string | undefined, fallback: number): number | undefined {
  if (raw === undefined) return fallback
  if (!/^\d+$/.test(raw)) return undefined
  const value = Number.parseInt(raw, 10)
  return value > 0 ? value : undefined
}

export const chatsCommand: Command = {
  name: 'chats',
  category: 'owner',
  permission: 'owner',
  description: 'List chats the bot has seen.',
  usage: USAGE,
  async run(ctx) {
    const limit = parseLimit(ctx.args[0], DEFAULT_LIMIT)
    if (limit === undefined) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const chats = ctx.db.chats.listAll().slice(0, limit)
    if (chats.length === 0) {
      await ctx.reply('No chats recorded yet.')
      return
    }

    const lines = [`*Chats* (showing ${chats.length})`]
    for (const chat of chats) {
      lines.push(`- ${chat.jid} [${chat.type}] updated ${new Date(chat.updatedAt).toISOString()}`)
    }
    await ctx.reply(lines.join('\n'))
  },
}
