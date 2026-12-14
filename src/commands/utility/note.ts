import type { Command } from '../types.js'

const USAGE = '/note add <title> <content...> | list | show <id> | delete <id>'

function parseId(token: string | undefined): number | null {
  if (!token) return null
  const id = Number(token)
  return Number.isInteger(id) && id > 0 ? id : null
}

export const noteCommand: Command = {
  name: 'note',
  aliases: ['notes'],
  category: 'utility',
  description: 'Save and read notes for this chat.',
  usage: USAGE,
  async run(ctx) {
    const [subcommand = 'list', ...rest] = ctx.args
    const chatJid = ctx.message.chatJid

    switch (subcommand.toLowerCase()) {
      case 'add': {
        const title = rest[0]?.trim()
        const content = rest.slice(1).join(' ').trim()
        if (!title || !content) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const note = ctx.db.notes.add(chatJid, ctx.message.senderJid, title, content, ctx.now())
        await ctx.reply(`📝 Saved note *#${note.id}*: ${note.title}`)
        return
      }
      case 'list': {
        const notes = ctx.db.notes.list(chatJid)
        if (notes.length === 0) {
          await ctx.reply('No notes yet. Add one with /note add <title> <content>.')
          return
        }
        const lines = ['*Notes*', ...notes.map((note) => `#${note.id} - ${note.title}`)]
        await ctx.reply(lines.join('\n'))
        return
      }
      case 'show': {
        const id = parseId(rest[0])
        if (id === null) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const note = ctx.db.notes.find(chatJid, id)
        if (!note) {
          await ctx.reply(`Note #${id} not found.`)
          return
        }
        await ctx.reply(`📝 *#${note.id} - ${note.title}*\n${note.content}`)
        return
      }
      case 'delete': {
        const id = parseId(rest[0])
        if (id === null) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const removed = ctx.db.notes.remove(chatJid, id)
        await ctx.reply(removed ? `🗑️ Note #${id} deleted.` : `Note #${id} not found.`)
        return
      }
      default:
        await ctx.reply(`Unknown note action "${subcommand}".\nUsage: ${USAGE}`)
    }
  },
}
