import { normalizeJid } from '../../core/jid.js'
import type { Command } from '../types.js'

const USAGE = '/export <jid> [limit]'

function safeJid(jid: string): string {
  return jid.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

function formatMessage(role: string, createdAt: number, content: string): string {
  return `[${new Date(createdAt).toISOString()}] ${role}:\n${content}\n`
}

export const exportCommand: Command = {
  name: 'export',
  category: 'owner',
  permission: 'owner',
  description: 'Export a chat transcript as a text document.',
  usage: USAGE,
  async run(ctx) {
    const rawJid = ctx.args[0]
    if (!rawJid) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    let limit: number | undefined
    if (ctx.args[1] !== undefined) {
      if (!/^\d+$/.test(ctx.args[1]) || Number.parseInt(ctx.args[1], 10) <= 0) {
        await ctx.reply(`Usage: ${USAGE}`)
        return
      }
      limit = Number.parseInt(ctx.args[1], 10)
    }

    const jid = normalizeJid(rawJid)
    if (!jid) {
      await ctx.reply(`Invalid JID: ${rawJid}`)
      return
    }

    const messages = ctx.db.messages.list(jid)
    const selected = limit === undefined ? messages : messages.slice(0, limit)
    if (selected.length === 0) {
      await ctx.reply(`No messages found for ${jid}.`)
      return
    }

    const lines = [
      `# Chat export: ${jid}`,
      `# Messages: ${selected.length}`,
      `# Generated: ${new Date(ctx.now()).toISOString()}`,
      '',
      ...selected.map((message) => formatMessage(message.role, message.createdAt, message.content)),
    ]
    const fileName = `chat-${safeJid(jid)}.txt`
    await ctx.whatsapp.sendMedia(ctx.chat.jid, {
      kind: 'document',
      buffer: Buffer.from(lines.join('\n'), 'utf8'),
      mimetype: 'text/plain',
      fileName,
    })
    await ctx.reply(`Exported ${selected.length} message(s) from ${jid} as ${fileName}.`)
  },
}
