import type { Command } from '../types.js'

export const settingsCommand: Command = {
  name: 'settings',
  category: 'owner',
  permission: 'owner',
  description: 'Show the active non-secret configuration.',
  async run(ctx) {
    const config = ctx.config
    const aiEnabled = config.openAiApiKey.trim().length > 0

    const lines = [
      '*Active settings*',
      `Prefix: \`${config.commandPrefix}\``,
      `Model: \`${config.openAiModel}\``,
      `Auth method: \`${config.whatsappAuthMethod}\``,
      `Rate limit: \`${config.rateLimitPerMinute}\` per minute`,
      `Max input: \`${config.maxInputChars}\` chars`,
      `Timeout: \`${config.commandTimeoutMs}\` ms`,
      `AI enabled: ${aiEnabled ? 'yes' : 'no'}`,
      `Environment: \`${config.nodeEnv}\``,
    ]

    await ctx.reply(lines.join('\n'))
  },
}
