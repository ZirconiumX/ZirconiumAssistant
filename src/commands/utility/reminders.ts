import type { Command } from '../types.js'

const LIST_LIMIT = 20

/** Formats a due timestamp as `YYYY-MM-DD HH:mm UTC`. */
function formatDue(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export const remindersCommand: Command = {
  name: 'reminders',
  category: 'utility',
  description: 'List pending reminders in this chat.',
  async run(ctx) {
    const pending = ctx.db.reminders.listPending(ctx.message.chatJid, LIST_LIMIT)

    if (pending.length === 0) {
      await ctx.reply('No pending reminders in this chat.')
      return
    }

    const lines = [`*Pending reminders (${pending.length})*`]
    for (const reminder of pending) {
      lines.push(`#${reminder.id} - ${formatDue(reminder.dueAt)} - ${reminder.message}`)
    }
    lines.push('Cancel one with /cancelreminder <id>.')
    await ctx.reply(lines.join('\n'))
  },
}
