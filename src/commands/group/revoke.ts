import type { Command } from '../types.js'

export const revokeCommand: Command = {
  name: 'revoke',
  aliases: ['revokelink'],
  category: 'group',
  scope: ['group'],
  description: 'Revoke the current invite link and generate a new one.',
  async run(ctx) {
    const code = await ctx.whatsapp.revokeGroupInviteCode(ctx.chat.jid)
    if (!code) {
      await ctx.reply("I couldn't revoke the invite link for this group.")
      return
    }
    await ctx.reply(`New invite link: https://chat.whatsapp.com/${code}`)
  },
}
