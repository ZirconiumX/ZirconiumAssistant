import { randomInt } from 'node:crypto'
import type { Command } from '../types.js'

const USAGE = '/password [length]'
const DEFAULT_LENGTH = 16
const MIN_LENGTH = 4
const MAX_LENGTH = 64

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz'
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGITS = '0123456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?'
const ALL = LOWERCASE + UPPERCASE + DIGITS + SYMBOLS

function pick(charset: string): string {
  return charset[randomInt(charset.length)] ?? ''
}

function shuffle(chars: string[]): void {
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const current = chars[i]
    const other = chars[j]
    if (current === undefined || other === undefined) continue
    chars[i] = other
    chars[j] = current
  }
}

export const passwordCommand: Command = {
  name: 'password',
  aliases: ['pass'],
  category: 'utility',
  description: 'Generate a strong random password.',
  usage: USAGE,
  async run(ctx) {
    const token = ctx.args[0]
    let length = DEFAULT_LENGTH

    if (token !== undefined) {
      if (!/^\d+$/.test(token)) {
        await ctx.reply(`Usage: ${USAGE} (${MIN_LENGTH}-${MAX_LENGTH})`)
        return
      }
      length = Number(token)
    }

    if (!Number.isSafeInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
      await ctx.reply(`Password length must be between ${MIN_LENGTH} and ${MAX_LENGTH}.`)
      return
    }

    const chars = [pick(LOWERCASE), pick(UPPERCASE), pick(DIGITS), pick(SYMBOLS)]
    while (chars.length < length) chars.push(pick(ALL))
    shuffle(chars)

    await ctx.reply(`Password (${length} chars):\n\`${chars.join('')}\``)
  },
}
