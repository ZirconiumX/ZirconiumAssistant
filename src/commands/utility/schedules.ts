import type { Command } from '../types.js'

const LIST_LIMIT = 20

/** Formats a due timestamp as `YYYY-MM-DD HH:mm UTC`. */
function formatDue(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export const schedulesCommand: Command = {
  name: 'schedules',
  category: 'utility',
  description: 'List pending scheduled messages in this chat.',
  async run(ctx) {
    const pending = ctx.db.scheduledMessages.listPending(ctx.message.chatJid, LIST_LIMIT)

    if (pending.length === 0) {
      await ctx.reply('No pending scheduled messages in this chat.')
      return
    }

    const lines = [`*Pending scheduled messages (${pending.length})*`]
    for (const scheduled of pending) {
      lines.push(`#${scheduled.id} - ${formatDue(scheduled.dueAt)} - ${scheduled.message}`)
    }
    lines.push('Cancel one with /cancelschedule <id>.')
    await ctx.reply(lines.join('\n'))
  },
}
