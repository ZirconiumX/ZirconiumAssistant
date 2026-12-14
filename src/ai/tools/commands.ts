import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'
import { AppError } from '../../core/errors.js'

/** Commands the agent may never invoke itself. */
const BLOCKED_COMMANDS = new Set(['ask', 'confirm', 'cancel'])

export function runCommandTool(deps: AgentToolDeps): AgentTool {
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

      try {
        return ok(await ctx.invokeCommand(command.name, commandArgs))
      } catch (error) {
        deps.logger.warn({ err: error, command: command.name }, 'agent command invocation failed')
        const message =
          error instanceof AppError && error.userMessage
            ? error.userMessage
            : `The /${command.name} command failed.`
        return fail(message)
      }
    },
  }
}
