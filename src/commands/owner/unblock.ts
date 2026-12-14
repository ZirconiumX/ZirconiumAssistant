import { normalizeJid } from '../../core/jid.js'
import type { Command } from '../types.js'

const USAGE = '/unblock <jid|phone>'

export const unblockCommand: Command = {
  name: 'unblock',
  category: 'owner',
  permission: 'owner',
  description: 'Unblock a contact.',
  usage: USAGE,
  risk: 'confirm',
  async run(ctx) {
    const target = ctx.args[0]
    if (!target) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const jid = normalizeJid(target)
    if (!jid) {
      await ctx.reply(`Invalid JID or phone number: ${target}`)
      return
    }

    await ctx.whatsapp.updateBlockStatus(jid, 'unblock')
    await ctx.reply(`Unblocked ${jid}.`)
  },
}
