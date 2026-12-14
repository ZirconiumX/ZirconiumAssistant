import type { Command } from '../types.js'

const USAGE = '/base64 <encode|decode> <text>'

function decodeBase64(input: string): string | null {
  const normalized = input.replace(/\s+/g, '')
  if (normalized.length === 0) return null
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) return null
  if (normalized.length % 4 === 1) return null

  const buffer = Buffer.from(normalized, 'base64')
  const canonical = buffer.toString('base64').replace(/=+$/, '')
  if (canonical !== normalized.replace(/=+$/, '')) return null
  return buffer.toString('utf8')
}

export const base64Command: Command = {
  name: 'base64',
  aliases: ['b64'],
  category: 'utility',
  description: 'Encode text to base64 or decode base64 text.',
  usage: USAGE,
  async run(ctx) {
    const mode = ctx.args[0]?.toLowerCase()
    const text = ctx.args.slice(1).join(' ')

    if (!mode || (mode !== 'encode' && mode !== 'decode') || text.length === 0) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    if (mode === 'encode') {
      await ctx.reply(`\`${Buffer.from(text, 'utf8').toString('base64')}\``)
      return
    }

    const decoded = decodeBase64(text)
    if (decoded === null) {
      await ctx.reply('Invalid base64 input.')
      return
    }
    await ctx.reply(decoded)
  },
}
