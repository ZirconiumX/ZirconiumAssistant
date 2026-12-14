import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { stickerCommand } from '../../src/commands/media/sticker.js'
import { toimgCommand } from '../../src/commands/media/toimg.js'
import { qrCommand } from '../../src/commands/media/qr.js'
import { audioCommand } from '../../src/commands/media/audio.js'
import { tovnCommand } from '../../src/commands/media/tovn.js'
import { createContextHarness } from '../fixtures/context.js'
import { createFakeWhatsAppActions, type FakeWhatsAppActions } from '../fixtures/whatsapp.js'
import type { Command } from '../../src/commands/types.js'
import type { MediaPayload } from '../../src/whatsapp/types.js'

const NO_MEDIA = 'Reply to an image, video, audio or sticker with this command.'

function sentMedia(fake: FakeWhatsAppActions): MediaPayload[] {
  return fake.calls
    .filter((call) => call.method === 'sendMedia')
    .map((call) => call.args[1] as MediaPayload)
}

function harnessWithMedia(command: Command, media: MediaPayload | undefined) {
  const whatsapp = createFakeWhatsAppActions(media ? { media } : {})
  const harness = createContextHarness({ command, whatsapp })
  return { ...harness, whatsapp }
}

async function tinyPng(): Promise<Buffer> {
  return sharp({
    create: { width: 4, height: 4, channels: 3, background: { r: 200, g: 30, b: 30 } },
  })
    .png()
    .toBuffer()
}

async function tinyWebp(): Promise<Buffer> {
  return sharp({
    create: { width: 4, height: 4, channels: 4, background: { r: 10, g: 120, b: 200, alpha: 1 } },
  })
    .webp()
    .toBuffer()
}

describe('/sticker', () => {
  it('converts an image into a webp sticker', async () => {
    const png = await tinyPng()
    const { ctx, whatsapp } = harnessWithMedia(stickerCommand, {
      kind: 'image',
      buffer: png,
      mimetype: 'image/png',
    })

    await stickerCommand.run(ctx)

    const sent = sentMedia(whatsapp)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.kind).toBe('sticker')
    const metadata = await sharp(sent[0]!.buffer).metadata()
    expect(metadata.format).toBe('webp')
    expect(Math.max(metadata.width ?? 0, metadata.height ?? 0)).toBeLessThanOrEqual(512)
  })

  it('downloads the quoted message when the command is a reply', async () => {
    const png = await tinyPng()
    const whatsapp = createFakeWhatsAppActions({ media: { kind: 'image', buffer: png } })
    const { ctx } = createContextHarness({
      command: stickerCommand,
      whatsapp,
      message: { quotedId: 'quoted-1' },
    })

    await stickerCommand.run(ctx)

    const download = whatsapp.calls.find((call) => call.method === 'downloadMedia')
    expect(download?.args).toEqual(['quoted-1'])
  })

  it('tells the user to reply with media when nothing is attached', async () => {
    const { ctx, whatsapp, replies } = harnessWithMedia(stickerCommand, undefined)

    await stickerCommand.run(ctx)

    expect(replies[0]).toBe(NO_MEDIA)
    expect(sentMedia(whatsapp)).toHaveLength(0)
  })
})

describe('/toimg', () => {
  it('converts a sticker into a png image', async () => {
    const webp = await tinyWebp()
    const { ctx, whatsapp } = harnessWithMedia(toimgCommand, { kind: 'sticker', buffer: webp })

    await toimgCommand.run(ctx)

    const sent = sentMedia(whatsapp)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.kind).toBe('image')
    expect(sent[0]?.mimetype).toBe('image/png')
    const metadata = await sharp(sent[0]!.buffer).metadata()
    expect(metadata.format).toBe('png')
  })

  it('rejects media that is not a sticker', async () => {
    const png = await tinyPng()
    const { ctx, whatsapp, replies } = harnessWithMedia(toimgCommand, { kind: 'image', buffer: png })

    await toimgCommand.run(ctx)

    expect(replies[0]).toContain('sticker')
    expect(sentMedia(whatsapp)).toHaveLength(0)
  })

  it('tells the user to reply with media when nothing is attached', async () => {
    const { ctx, replies } = harnessWithMedia(toimgCommand, undefined)

    await toimgCommand.run(ctx)

    expect(replies[0]).toBe(NO_MEDIA)
  })
})

describe('/qr', () => {
  it('sends a png QR code with a caption', async () => {
    const { ctx, whatsapp } = createContextHarness({
      command: qrCommand,
      args: ['hello', 'world'],
    })

    await qrCommand.run(ctx)

    const sent = sentMedia(whatsapp)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.kind).toBe('image')
    expect(sent[0]?.mimetype).toBe('image/png')
    expect(sent[0]?.caption).toContain('hello world')
    const metadata = await sharp(sent[0]!.buffer).metadata()
    expect(metadata.format).toBe('png')
  })

  it('shows usage for empty text', async () => {
    const { ctx, whatsapp, replies } = createContextHarness({ command: qrCommand })

    await qrCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
    expect(sentMedia(whatsapp)).toHaveLength(0)
  })
})

describe('/audio', () => {
  it('forwards an audio message without re-encoding', async () => {
    const buffer = Buffer.from('fake-audio-bytes')
    const { ctx, whatsapp } = harnessWithMedia(audioCommand, {
      kind: 'audio',
      buffer,
      mimetype: 'audio/ogg',
    })

    await audioCommand.run(ctx)

    const sent = sentMedia(whatsapp)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.kind).toBe('audio')
    expect(sent[0]?.buffer).toBe(buffer)
    expect(sent[0]?.mimetype).toBe('audio/ogg')
  })

  it('rejects media that is not audio or video', async () => {
    const png = await tinyPng()
    const { ctx, whatsapp, replies } = harnessWithMedia(audioCommand, { kind: 'image', buffer: png })

    await audioCommand.run(ctx)

    expect(replies[0]).toContain('audio or video')
    expect(sentMedia(whatsapp)).toHaveLength(0)
  })
})

describe('/tovn', () => {
  it('rejects media that is not audio or video', async () => {
    const png = await tinyPng()
    const { ctx, whatsapp, replies } = harnessWithMedia(tovnCommand, { kind: 'image', buffer: png })

    await tovnCommand.run(ctx)

    expect(replies[0]).toContain('audio or video')
    expect(sentMedia(whatsapp)).toHaveLength(0)
  })

  it('tells the user to reply with media when nothing is attached', async () => {
    const { ctx, replies } = harnessWithMedia(tovnCommand, undefined)

    await tovnCommand.run(ctx)

    expect(replies[0]).toBe(NO_MEDIA)
  })
})
