import type { Command } from '../types.js'

const USAGE = '/define <word>'
const TIMEOUT_MS = 10_000

interface DictionaryDefinition {
  definition?: string
  example?: string
}

interface DictionaryMeaning {
  partOfSpeech?: string
  definitions?: DictionaryDefinition[]
}

interface DictionaryEntry {
  word?: string
  meanings?: DictionaryMeaning[]
}

export const defineCommand: Command = {
  name: 'define',
  aliases: ['dictionary'],
  category: 'utility',
  description: 'Look up the definition of a word.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const word = ctx.args.join(' ').trim()
    if (!word) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    try {
      const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (response.status === 404) {
        await ctx.reply(`No definition found for *${word}*.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as DictionaryEntry[]
      const entry = Array.isArray(data) ? data[0] : undefined
      const meaning = entry?.meanings?.[0]
      const definition = meaning?.definitions?.[0]

      if (!definition?.definition) {
        await ctx.reply(`No definition found for *${word}*.`)
        return
      }

      const heading = `📖 *${entry?.word ?? word}*${
        meaning?.partOfSpeech ? ` _(${meaning.partOfSpeech})_` : ''
      }`
      const lines = [heading, definition.definition]
      if (definition.example) lines.push(`_Example:_ ${definition.example}`)
      await ctx.reply(lines.join('\n'))
    } catch {
      await ctx.reply(`Could not look up *${word}* right now. Try again later.`)
    }
  },
}
