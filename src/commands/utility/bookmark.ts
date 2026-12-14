import type { Command } from '../types.js'

const USAGE = '/bookmark add <content...> | list | remove <id>'

function parseId(token: string | undefined): number | null {
  if (!token) return null
  const id = Number(token)
  return Number.isInteger(id) && id > 0 ? id : null
}

export const bookmarkCommand: Command = {
  name: 'bookmark',
  aliases: ['bookmarks'],
  category: 'utility',
  description: 'Bookmark links and snippets for this chat.',
  usage: USAGE,
  async run(ctx) {
    const [subcommand = 'list', ...rest] = ctx.args
    const chatJid = ctx.message.chatJid

    switch (subcommand.toLowerCase()) {
      case 'add': {
        const content = rest.join(' ').trim()
        if (!content) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const bookmark = ctx.db.bookmarks.add(chatJid, ctx.message.senderJid, content, ctx.now())
        await ctx.reply(`🔖 Bookmarked *#${bookmark.id}*: ${bookmark.content}`)
        return
      }
      case 'list': {
        const bookmarks = ctx.db.bookmarks.list(chatJid)
        if (bookmarks.length === 0) {
          await ctx.reply('No bookmarks yet. Add one with /bookmark add <content>.')
          return
        }
        const lines = ['*Bookmarks*', ...bookmarks.map((bookmark) => `#${bookmark.id} - ${bookmark.content}`)]
        await ctx.reply(lines.join('\n'))
        return
      }
      case 'remove': {
        const id = parseId(rest[0])
        if (id === null) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const removed = ctx.db.bookmarks.remove(chatJid, id)
        await ctx.reply(removed ? `🗑️ Bookmark #${id} removed.` : `Bookmark #${id} not found.`)
        return
      }
      default:
        await ctx.reply(`Unknown bookmark action "${subcommand}".\nUsage: ${USAGE}`)
    }
  },
}
