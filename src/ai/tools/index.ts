import type { CommandRegistry } from '../../commands/registry.js'
import type { Config } from '../../config.js'
import type { Clock } from '../../core/clock.js'
import { CalculationError, evaluateExpression, formatNumber } from '../../core/calculator.js'
import { parseDuration } from '../../core/duration.js'
import type { Logger } from '../../core/logger.js'
import { formatDuration } from '../../core/text.js'
import type { Repositories } from '../../db/repositories/index.js'
import { fail, ok, type AgentTool } from './types.js'

export interface AgentToolDeps {
  repos: Repositories
  config: Config
  clock: Clock
  logger: Logger
  registry: CommandRegistry
}

const MIN_REMINDER_MS = 10_000
const MAX_REMINDER_MS = 30 * 24 * 60 * 60 * 1000
const SEARCH_TIMEOUT_MS = 10_000
const MAX_SEARCH_RESULTS = 5

/** Commands the agent may never invoke itself. */
const BLOCKED_COMMANDS = new Set(['ask', 'confirm', 'cancel'])

const calculateTool: AgentTool = {
  name: 'calculate',
  description: 'Evaluate an arithmetic expression. Supports + - * / % ^, parentheses and decimals.',
  parameters: {
    type: 'object',
    properties: {
      expression: { type: 'string', description: 'Expression to evaluate, e.g. (2 + 3) * 4' },
    },
    required: ['expression'],
    additionalProperties: false,
  },
  async run(args) {
    const expression = typeof args.expression === 'string' ? args.expression : ''
    if (!expression.trim()) return fail('expression is required')
    try {
      return ok(`${expression} = ${formatNumber(evaluateExpression(expression))}`)
    } catch (error) {
      if (error instanceof CalculationError) return fail(error.message)
      throw error
    }
  },
}

function currentTimeTool(clock: Clock): AgentTool {
  return {
    name: 'current_time',
    description: 'Get the current date and time in the server timezone.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run() {
      const now = clock.now()
      return ok(`${new Date(now).toString()} (epoch ms: ${now})`)
    },
  }
}

function setReminderTool(deps: AgentToolDeps): AgentTool {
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

function searchMemoryTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'search_memory',
    description: 'Search earlier AI conversation messages in the current chat.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text to look for' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (query.length < 2) return fail('query must be at least 2 characters')

      const matches = deps.repos.messages.search(ctx.chat.jid, query, MAX_SEARCH_RESULTS)
      if (matches.length === 0) return ok('No matching messages.')
      return ok(
        matches
          .map(
            (message) =>
              `[${new Date(message.createdAt).toISOString()}] ${message.role}: ${message.content.slice(0, 300)}`,
          )
          .join('\n'),
      )
    },
  }
}

function runCommandTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'run_command',
    description:
      'Run one of the bot commands on behalf of the user. Use it when a task maps to an existing command (for example ping, status, remind). Owner commands require owner permission and may need confirmation.',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command name without the prefix' },
        args: { type: 'array', items: { type: 'string' }, description: 'Command arguments' },
      },
      required: ['command'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const name = typeof args.command === 'string' ? args.command.replace(/^\//, '').toLowerCase() : ''
      const commandArgs = Array.isArray(args.args)
        ? args.args.filter((value): value is string => typeof value === 'string')
        : []
      if (!name) return fail('command is required')

      const command = deps.registry.resolve(name)
      if (!command) return fail(`Unknown command: /${name}`)
      if (BLOCKED_COMMANDS.has(command.name)) return fail(`/${command.name} cannot be run by the agent.`)
      if (command.permission === 'owner' && !ctx.isOwner) {
        return fail('That command is restricted to the bot owner.')
      }

      if ((command.risk ?? 'safe') === 'confirm') {
        const invocation = `/${command.name}${commandArgs.length ? ` ${commandArgs.join(' ')}` : ''}`
        return {
          status: 'confirm',
          description: invocation,
          execute: () => ctx.invokeCommand(command.name, commandArgs),
        }
      }

      return ok(await ctx.invokeCommand(command.name, commandArgs))
    },
  }
}

function webSearchTool(deps: AgentToolDeps, searchUrl: string): AgentTool {
  return {
    name: 'web_search',
    description: 'Search the web and return the top results with titles, URLs and snippets.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    async run(args) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (!query) return fail('query is required')

      const url = new URL(searchUrl)
      url.searchParams.set('q', query)
      url.searchParams.set('format', 'json')

      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) })
        if (!response.ok) return fail(`Search failed with HTTP ${response.status}.`)

        const data = (await response.json()) as {
          results?: Array<{ title?: string; url?: string; content?: string }>
        }
        const results = (data.results ?? []).slice(0, MAX_SEARCH_RESULTS)
        if (results.length === 0) return ok('No results.')

        return ok(
          results
            .map(
              (result, index) =>
                `${index + 1}. ${result.title ?? '(untitled)'}\n${result.url ?? ''}\n${result.content ?? ''}`.trim(),
            )
            .join('\n\n'),
        )
      } catch (error) {
        deps.logger.warn({ err: error, query }, 'web search failed')
        return fail('Web search failed.')
      }
    },
  }
}

/** Builds the tool set available to the agent for this deployment. */
export function createAgentTools(deps: AgentToolDeps): AgentTool[] {
  const tools: AgentTool[] = [
    calculateTool,
    currentTimeTool(deps.clock),
    setReminderTool(deps),
    searchMemoryTool(deps),
    runCommandTool(deps),
  ]
  if (deps.config.searchUrl) tools.push(webSearchTool(deps, deps.config.searchUrl))
  return tools
}
