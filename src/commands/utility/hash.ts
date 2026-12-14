import { createHash } from 'node:crypto'
import type { Command } from '../types.js'

const USAGE = '/hash <algorithm> <text>'
const ALGORITHMS = ['md5', 'sha1', 'sha256', 'sha512'] as const

export const hashCommand: Command = {
  name: 'hash',
  category: 'utility',
  description: 'Hash text with md5, sha1, sha256 or sha512.',
  usage: USAGE,
  async run(ctx) {
    const algorithm = ctx.args[0]?.toLowerCase()
    const text = ctx.args.slice(1).join(' ')

    if (!algorithm || text.length === 0) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }
    if (!(ALGORITHMS as readonly string[]).includes(algorithm)) {
      await ctx.reply(`Unsupported algorithm "${algorithm}". Use one of: ${ALGORITHMS.join(', ')}.`)
      return
    }

    const digest = createHash(algorithm).update(text, 'utf8').digest('hex')
    await ctx.reply(`*${algorithm}*: \`${digest}\``)
  },
}
