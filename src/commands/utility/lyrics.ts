import type { Command } from '../types.js'

const USAGE = '/lyrics <artist> - <title> (e.g. /lyrics Queen - Bohemian Rhapsody)'
const TIMEOUT_MS = 10_000
const MAX_LYRICS = 1500

interface LyricsResponse {
  lyrics?: string
}

export const lyricsCommand: Command = {
  name: 'lyrics',
  aliases: ['song'],
  category: 'utility',
  description: 'Look up the lyrics of a song.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const input = ctx.args.join(' ').trim()
    const separator = input.indexOf(' - ')
    if (!input || separator <= 0) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const artist = input.slice(0, separator).trim()
    const title = input.slice(separator + 3).trim()
    if (!artist || !title) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    try {
      const response = await fetch(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (response.status === 404) {
        await ctx.reply(`No lyrics found for *${title}* by ${artist}.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as LyricsResponse
      const lyrics = data.lyrics?.trim()
      if (!lyrics) {
        await ctx.reply(`No lyrics found for *${title}* by ${artist}.`)
        return
      }

      const excerpt =
        lyrics.length > MAX_LYRICS ? `${lyrics.slice(0, MAX_LYRICS).trimEnd()}…` : lyrics
      await ctx.reply(`🎵 *${title}* - ${artist}\n\n${excerpt}`)
    } catch {
      await ctx.reply(`Could not look up lyrics for *${title}* right now. Try again later.`)
    }
  },
}
