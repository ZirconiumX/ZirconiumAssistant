import QRCode from 'qrcode'
import type { Command } from '../types.js'

const USAGE = '/qr <text>'

export const qrCommand: Command = {
  name: 'qr',
  aliases: ['qrcode'],
  category: 'utility',
  description: 'Generate a QR code image for text.',
  usage: USAGE,
  cooldown: 2,
  async run(ctx) {
    const text = ctx.args.join(' ').trim()
    if (!text) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const buffer = await QRCode.toBuffer(text, { type: 'png', width: 512 })
    await ctx.whatsapp.sendMedia(ctx.chat.jid, {
      kind: 'image',
      buffer,
      mimetype: 'image/png',
      caption: `QR code for: ${text}`,
    })
  },
}
