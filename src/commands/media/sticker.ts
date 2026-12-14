import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import sharp from 'sharp'
import type { MediaPayload } from '../../whatsapp/types.js'
import type { Command, CommandContext } from '../types.js'

const execFileAsync = promisify(execFile)
const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg'
const NO_MEDIA = 'Reply to an image, video, audio or sticker with this command.'

async function loadMedia(ctx: CommandContext): Promise<MediaPayload | undefined> {
  const mediaId = ctx.message.quotedId ?? ctx.message.id
  if (!mediaId) return undefined
  return ctx.whatsapp.downloadMedia(mediaId)
}

async function imageToSticker(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
    .webp()
    .toBuffer()
}

async function videoToSticker(buffer: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'zircon-sticker-'))
  try {
    const input = join(dir, 'input')
    const output = join(dir, 'sticker.webp')
    await writeFile(input, buffer)
    await execFileAsync(FFMPEG, [
      '-y',
      '-i',
      input,
      '-vframes',
      '1',
      '-vf',
      "scale='min(512,iw)':-2",
      '-f',
      'webp',
      output,
    ])
    return await readFile(output)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const stickerCommand: Command = {
  name: 'sticker',
  aliases: ['stick'],
  category: 'utility',
  description: 'Turn an image or video into a sticker.',
  usage: '/sticker (reply to an image or video)',
  cooldown: 3,
  async run(ctx) {
    const media = await loadMedia(ctx)
    if (!media) {
      await ctx.reply(NO_MEDIA)
      return
    }

    if (media.kind === 'sticker') {
      await ctx.whatsapp.sendMedia(ctx.chat.jid, { kind: 'sticker', buffer: media.buffer })
      return
    }

    if (media.kind !== 'image' && media.kind !== 'video') {
      await ctx.reply('Reply to an image or video with /sticker.')
      return
    }

    const buffer =
      media.kind === 'image' ? await imageToSticker(media.buffer) : await videoToSticker(media.buffer)
    await ctx.whatsapp.sendMedia(ctx.chat.jid, { kind: 'sticker', buffer })
  },
}
