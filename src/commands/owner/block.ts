import { normalizeJid } from '../../core/jid.js'
import type { Command } from '../types.js'

const USAGE = '/block <jid|phone>'

export const blockCommand: Command = {
  name: 'block',
  category: 'owner',
  permission: 'owner',
  description: 'Block a contact.',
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

    await ctx.whatsapp.updateBlockStatus(jid, 'block')
    await ctx.reply(`Blocked ${jid}.`)
  },
}
