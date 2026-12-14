import type { Command } from '../types.js'

const USAGE = '/model [name|clear]'

export const modelCommand: Command = {
  name: 'model',
  category: 'owner',
  permission: 'owner',
  description: 'Show or change the AI model used in this chat.',
  usage: USAGE,
  risk: 'confirm',
  async run(ctx) {
    const name = ctx.args.join(' ').trim()

    if (!name) {
      const current = ctx.chat.model ?? ctx.config.openAiModel
      await ctx.reply(`Model for this chat: ${current}${ctx.chat.model ? '' : ' (default)'}`)
      return
    }

    if (name === 'clear' || name === 'default') {
      ctx.db.chats.setModel(ctx.chat.jid, null, ctx.now())
      await ctx.reply(`Model reset to the default: ${ctx.config.openAiModel}`)
      return
    }

    ctx.db.chats.setModel(ctx.chat.jid, name, ctx.now())
    await ctx.reply(`Model for this chat set to: ${name}`)
  },
}
