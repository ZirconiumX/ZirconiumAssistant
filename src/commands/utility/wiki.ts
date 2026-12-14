import type { Command } from '../types.js'

const USAGE = '/wiki <query> (e.g. /wiki zirconium)'
const TIMEOUT_MS = 10_000

interface WikiSummary {
  title?: string
  extract?: string
  content_urls?: { desktop?: { page?: string } }
}

export const wikiCommand: Command = {
  name: 'wiki',
  aliases: ['wikipedia'],
  category: 'utility',
  description: 'Look up a topic on Wikipedia.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const query = ctx.args.join(' ').trim()
    if (!query) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (response.status === 404) {
        await ctx.reply(`No Wikipedia article found for *${query}*.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as WikiSummary
      const title = data.title ?? query
      const lines = [`📚 *${title}*`]
      if (data.extract) lines.push(data.extract)
      const url = data.content_urls?.desktop?.page
      if (url) lines.push(url)
      await ctx.reply(lines.join('\n\n'))
    } catch {
      await ctx.reply(`Could not look up *${query}* on Wikipedia right now. Try again later.`)
    }
  },
}
