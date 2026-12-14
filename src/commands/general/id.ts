import type { Command } from '../types.js'

export const idCommand: Command = {
  name: 'id',
  category: 'general',
  description: 'Show the chat and sender WhatsApp IDs.',
  async run(ctx) {
    await ctx.reply(
      [`*Chat:* \`${ctx.message.chatJid}\``, `*Sender:* \`${ctx.message.senderJid}\``].join('\n'),
    )
  },
}
