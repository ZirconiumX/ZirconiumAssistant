import sharp from 'sharp'
import type { MediaPayload } from '../../whatsapp/types.js'
import type { Command, CommandContext } from '../types.js'

const NO_MEDIA = 'Reply to an image, video, audio or sticker with this command.'

async function loadMedia(ctx: CommandContext): Promise<MediaPayload | undefined> {
  const mediaId = ctx.message.quotedId ?? ctx.message.id
  if (!mediaId) return undefined
  return ctx.whatsapp.downloadMedia(mediaId)
}

export const toimgCommand: Command = {
  name: 'toimg',
  aliases: ['toimage'],
  category: 'utility',
  description: 'Convert a sticker back into an image.',
  usage: '/toimg (reply to a sticker)',
  cooldown: 3,
  async run(ctx) {
    const media = await loadMedia(ctx)
    if (!media) {
      await ctx.reply(NO_MEDIA)
      return
    }

    if (media.kind !== 'sticker') {
      await ctx.reply('Reply to a sticker with /toimg.')
      return
    }

    const buffer = await sharp(media.buffer).png().toBuffer()
    await ctx.whatsapp.sendMedia(ctx.chat.jid, {
      kind: 'image',
      buffer,
      mimetype: 'image/png',
    })
  },
}
