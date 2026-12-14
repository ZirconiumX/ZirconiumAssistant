import { parseDuration } from '../../core/duration.js'
import { formatDuration } from '../../core/text.js'
import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'

const MIN_DELAY_MS = 10_000
const MAX_DELAY_MS = 30 * 24 * 60 * 60 * 1000

export function scheduleMessageTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'schedule_message',
    description:
      'Send a message to the current chat after a delay. Use a duration such as 30s, 10m, 1h30m or 2d.',
    parameters: {
      type: 'object',
      properties: {
        duration: { type: 'string', description: 'Delay before sending, e.g. 10m' },
        text: { type: 'string', description: 'Message to send' },
      },
      required: ['duration', 'text'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const durationToken = typeof args.duration === 'string' ? args.duration : ''
      const text = typeof args.text === 'string' ? args.text.trim() : ''
      if (!durationToken || !text) return fail('duration and text are required')

      const delayMs = parseDuration(durationToken)
      if (delayMs === null) return fail(`Invalid duration "${durationToken}".`)
      if (delayMs < MIN_DELAY_MS) return fail('The delay must be at least 10 seconds.')
      if (delayMs > MAX_DELAY_MS) return fail('The delay can be at most 30 days.')

      deps.repos.scheduledMessages.create(ctx.chat.jid, ctx.senderJid, text, deps.clock.now() + delayMs)
      return ok(`Message scheduled in ${formatDuration(delayMs)}: ${text}`)
    },
  }
}
