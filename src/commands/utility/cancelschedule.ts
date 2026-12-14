import type { Command } from '../types.js'

const USAGE = '/cancelschedule <id>'

export const cancelScheduleCommand: Command = {
  name: 'cancelschedule',
  aliases: ['delschedule'],
  category: 'utility',
  description: 'Cancel a pending scheduled message in this chat.',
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

    const deleted = ctx.db.scheduledMessages.deletePending(ctx.message.chatJid, id)
    if (!deleted) {
      await ctx.reply(`No pending scheduled message with id #${id} in this chat.`)
      return
    }
    await ctx.reply(`Scheduled message #${id} cancelled.`)
  },
}
