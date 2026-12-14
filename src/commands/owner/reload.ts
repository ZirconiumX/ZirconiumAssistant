import type { Command } from '../types.js'

export const reloadCommand: Command = {
  name: 'reload',
  category: 'owner',
  permission: 'owner',
  description: 'Reconnect the WhatsApp socket.',
  cooldown: 30,
  risk: 'confirm',
  async run(ctx) {
    if (!ctx.reload) {
      await ctx.reply('Reload is not available in this environment.')
      return
    }
    await ctx.reply('Reconnecting...')
    await ctx.reload()
  },
}
