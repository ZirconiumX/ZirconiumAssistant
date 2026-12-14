import { parseDuration } from '../../core/duration.js'
import { formatDuration } from '../../core/text.js'
import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'

const MIN_REMINDER_MS = 10_000
const MAX_REMINDER_MS = 30 * 24 * 60 * 60 * 1000

export function setReminderTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'set_reminder',
    description: 'Create a reminder in the current chat. Use a duration such as 30s, 10m, 1h30m or 2d.',
    parameters: {
      type: 'object',
      properties: {
        duration: { type: 'string', description: 'Delay before the reminder, e.g. 10m' },
        text: { type: 'string', description: 'What to remind the user about' },
      },
      required: ['duration', 'text'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const durationToken = typeof args.duration === 'string' ? args.duration : ''
      const text = typeof args.text === 'string' ? args.text.trim() : ''
      if (!durationToken || !text) return fail('duration and text are required')

      const durationMs = parseDuration(durationToken)
      if (durationMs === null) return fail(`Invalid duration "${durationToken}".`)
      if (durationMs < MIN_REMINDER_MS) return fail('The reminder must be at least 10 seconds from now.')
      if (durationMs > MAX_REMINDER_MS) return fail('The reminder can be at most 30 days from now.')

      deps.repos.reminders.create(ctx.chat.jid, ctx.senderJid, text, deps.clock.now() + durationMs)
      return ok(`Reminder set for ${formatDuration(durationMs)} from now: ${text}`)
    },
  }
}

export function listRemindersTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'list_reminders',
    description: 'List pending reminders in the current chat with their ids and due times.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run(_args, ctx) {
      const reminders = deps.repos.reminders.listPending(ctx.chat.jid)
      if (reminders.length === 0) return ok('No pending reminders.')
      return ok(
        reminders
          .map((reminder) => `#${reminder.id} due ${new Date(reminder.dueAt).toISOString()}: ${reminder.message}`)
          .join('\n'),
      )
    },
  }
}

export function cancelReminderTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'cancel_reminder',
    description: 'Cancel a pending reminder in this chat by id. Requires user confirmation.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number', description: 'Reminder id from list_reminders' } },
      required: ['id'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const id = Number(args.id)
      if (!Number.isInteger(id) || id <= 0) return fail('id must be a positive integer')

      const reminder = deps.repos.reminders.findPendingById(ctx.chat.jid, id)
      if (!reminder) return fail(`Reminder #${id} not found in this chat.`)

      return {
        status: 'confirm',
        description: `Cancel reminder #${id}: ${reminder.message}`,
        execute: async () => {
          const deleted = deps.repos.reminders.deletePending(ctx.chat.jid, id)
          return deleted ? `Reminder #${id} cancelled.` : `Reminder #${id} was already sent or cancelled.`
        },
      }
    },
  }
}
