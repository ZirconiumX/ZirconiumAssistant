import type { Command } from '../types.js'

const USAGE = '/ai on | off | status'

export const aiCommand: Command = {
  name: 'ai',
  category: 'owner',
  permission: 'owner',
  description: 'Turn AI auto-replies on or off in this chat.',
  usage: USAGE,
  risk: 'confirm',
  async run(ctx) {
    const action = (ctx.args[0] ?? 'status').toLowerCase()

    if (action === 'status') {
      await ctx.reply(`AI mode is ${ctx.chat.aiMode ? 'ON' : 'OFF'} in this chat.`)
      return
    }

    if (action === 'on' || action === 'off') {
      const enabled = action === 'on'
      ctx.db.chats.setAiMode(ctx.chat.jid, enabled, ctx.now())
      await ctx.reply(`AI mode is now ${enabled ? 'ON' : 'OFF'} in this chat.`)
      return
    }

    await ctx.reply(`Usage: ${USAGE}`)
  },
}
