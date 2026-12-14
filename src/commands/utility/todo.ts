import type { Command } from '../types.js'

const USAGE = '/todo add <text> | list | done <id> | remove <id>'

function parseId(token: string | undefined): number | null {
  if (!token) return null
  const id = Number(token)
  return Number.isInteger(id) && id > 0 ? id : null
}

export const todoCommand: Command = {
  name: 'todo',
  aliases: ['todos'],
  category: 'utility',
  description: 'Keep a to-do list for this chat.',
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
        const todo = ctx.db.todos.add(chatJid, ctx.message.senderJid, content, ctx.now())
        await ctx.reply(`✅ Added todo *#${todo.id}*: ${todo.content}`)
        return
      }
      case 'list': {
        const todos = ctx.db.todos.list(chatJid)
        if (todos.length === 0) {
          await ctx.reply('No open todos. Add one with /todo add <text>.')
          return
        }
        const lines = ['*Open todos*', ...todos.map((todo) => `#${todo.id} - ${todo.content}`)]
        await ctx.reply(lines.join('\n'))
        return
      }
      case 'done': {
        const id = parseId(rest[0])
        if (id === null) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const completed = ctx.db.todos.complete(chatJid, id, ctx.now())
        await ctx.reply(completed ? `☑️ Todo #${id} marked as done.` : `Todo #${id} not found.`)
        return
      }
      case 'remove': {
        const id = parseId(rest[0])
        if (id === null) {
          await ctx.reply(`Usage: ${USAGE}`)
          return
        }
        const removed = ctx.db.todos.remove(chatJid, id)
        await ctx.reply(removed ? `🗑️ Todo #${id} removed.` : `Todo #${id} not found.`)
        return
      }
      default:
        await ctx.reply(`Unknown todo action "${subcommand}".\nUsage: ${USAGE}`)
    }
  },
}
