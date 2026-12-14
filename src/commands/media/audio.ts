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

async function extractMp3(buffer: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'zircon-audio-'))
  try {
    const input = join(dir, 'input')
    const output = join(dir, 'audio.mp3')
    await writeFile(input, buffer)
    await execFileAsync(FFMPEG, ['-y', '-i', input, '-vn', '-c:a', 'libmp3lame', '-q:a', '4', output])
    return await readFile(output)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const audioCommand: Command = {
  name: 'audio',
  aliases: ['mp3'],
  category: 'utility',
  description: 'Extract the audio track from a video or forward an audio message.',
  usage: '/audio (reply to a video or audio)',
  cooldown: 3,
  async run(ctx) {
    const media = await loadMedia(ctx)
    if (!media) {
      await ctx.reply(NO_MEDIA)
      return
    }

    if (media.kind === 'audio') {
      await ctx.whatsapp.sendMedia(ctx.chat.jid, {
        kind: 'audio',
        buffer: media.buffer,
        mimetype: media.mimetype ?? 'audio/mpeg',
      })
      return
    }

    if (media.kind !== 'video') {
      await ctx.reply('Reply to an audio or video with /audio.')
      return
    }

    const buffer = await extractMp3(media.buffer)
    await ctx.whatsapp.sendMedia(ctx.chat.jid, {
      kind: 'audio',
      buffer,
      mimetype: 'audio/mpeg',
    })
  },
}
