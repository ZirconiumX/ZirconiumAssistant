import type { Command } from '../types.js'

const USAGE = '/cancelreminder <id>'

export const cancelReminderCommand: Command = {
  name: 'cancelreminder',
  aliases: ['delreminder'],
  category: 'utility',
  description: 'Cancel a pending reminder in this chat.',
  usage: USAGE,
  risk: 'confirm',
  async run(ctx) {
    const token = ctx.args[0]
    if (token === undefined || !/^\d+$/.test(token)) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const id = Number(token)
    if (!Number.isSafeInteger(id)) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const deleted = ctx.db.reminders.deletePending(ctx.message.chatJid, id)
    if (!deleted) {
      await ctx.reply(`No pending reminder with id #${id} in this chat.`)
      return
    }
    await ctx.reply(`Reminder #${id} cancelled.`)
  },
}
