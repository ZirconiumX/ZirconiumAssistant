import type { Command } from '../types.js'

const LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const
const USAGE = `/logs <${LEVELS.join('|')}>`

export const logsCommand: Command = {
  name: 'logs',
  category: 'owner',
  permission: 'owner',
  description: 'Set the runtime log level.',
  usage: USAGE,
  async run(ctx) {
    const level = ctx.args[0]?.toLowerCase()
    if (!level) {
      await ctx.reply(`Current log level: ${ctx.logger.level}\nUsage: ${USAGE}`)
      return
    }

    if (!LEVELS.some((candidate) => candidate === level)) {
      await ctx.reply(`Invalid log level: ${level}\nUsage: ${USAGE}`)
      return
    }

    ctx.logger.level = level
    await ctx.reply(`Log level set to ${level}.`)
  },
}
