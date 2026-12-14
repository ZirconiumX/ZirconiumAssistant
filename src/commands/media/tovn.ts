import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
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

async function toVoiceNote(buffer: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'zircon-vn-'))
  try {
    const input = join(dir, 'input')
    const output = join(dir, 'voice.ogg')
    await writeFile(input, buffer)
    await execFileAsync(FFMPEG, [
      '-y',
      '-i',
      input,
      '-vn',
      '-c:a',
      'libopus',
      '-b:a',
      '64k',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-f',
      'ogg',
      output,
    ])
    return await readFile(output)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const tovnCommand: Command = {
  name: 'tovn',
  aliases: ['voicenote'],
  category: 'utility',
  description: 'Convert audio or video into a WhatsApp voice note.',
  usage: '/tovn (reply to an audio or video)',
  cooldown: 3,
  async run(ctx) {
    const media = await loadMedia(ctx)
    if (!media) {
      await ctx.reply(NO_MEDIA)
      return
    }

    if (media.kind !== 'audio' && media.kind !== 'video') {
      await ctx.reply('Reply to an audio or video with /tovn.')
      return
    }

    const buffer = await toVoiceNote(media.buffer)
    await ctx.whatsapp.sendMedia(ctx.chat.jid, {
      kind: 'audio',
      buffer,
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true,
    })
  },
}
