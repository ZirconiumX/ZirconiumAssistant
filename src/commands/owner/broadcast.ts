import type { Command } from '../types.js'

const USAGE = '/broadcast [--dry] <text>'
const SEND_INTERVAL_MS = 500

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const broadcastCommand: Command = {
  name: 'broadcast',
  category: 'owner',
  permission: 'owner',
  description: 'Send a message to every chat the bot has seen.',
  usage: USAGE,
  cooldown: 30,
  risk: 'confirm',
  async run(ctx) {
    const text = ctx.args.join(' ').trim()
    if (!text) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const targets = ctx.db.chats.listAll().filter((chat) => chat.jid !== ctx.chat.jid)
    if (targets.length === 0) {
      await ctx.reply('No other chats to broadcast to.')
      return
    }

    if (ctx.flags.dry === 'true') {
      await ctx.reply(`Dry run: would send to ${targets.length} chat(s).`)
      return
    }

    let sent = 0
    for (const [index, chat] of targets.entries()) {
      try {
        await ctx.sendTo(chat.jid, text)
        sent++
      } catch (error) {
        ctx.logger.warn({ err: error, chatJid: chat.jid }, 'broadcast delivery failed')
      }
      // Throttle to reduce the risk of WhatsApp flagging the account.
      if (index < targets.length - 1) await sleep(SEND_INTERVAL_MS)
    }

    await ctx.reply(`Broadcast sent to ${sent}/${targets.length} chat(s).`)
  },
}
