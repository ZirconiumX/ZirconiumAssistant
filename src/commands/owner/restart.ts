import type { Command } from '../types.js'

export const restartCommand: Command = {
  name: 'restart',
  category: 'owner',
  permission: 'owner',
  description: 'Restart the bot process.',
  risk: 'confirm',
  async run(ctx) {
    if (!ctx.restart) {
      await ctx.reply('Restart is not available in this environment.')
      return
    }

    await ctx.reply('Restarting...')
    ctx.restart()
  },
}
