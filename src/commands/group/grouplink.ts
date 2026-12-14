import type { Command } from '../types.js'

export const grouplinkCommand: Command = {
  name: 'grouplink',
  aliases: ['link'],
  category: 'group',
  scope: ['group'],
  description: 'Show the invite link of this group.',
  async run(ctx) {
    const code = await ctx.whatsapp.getGroupInviteCode(ctx.chat.jid)
    if (!code) {
      await ctx.reply("I couldn't get an invite link for this group.")
      return
    }
    await ctx.reply(`https://chat.whatsapp.com/${code}`)
  },
}
