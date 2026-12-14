import type { Command } from '../types.js'

const USAGE = '/ship <name a> [name b] (e.g. /ship Alice Bob)'

/** Small deterministic 32-bit FNV-1a hash, shared by the fun commands. */
export function hashString(input: string): number {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Renders a text progress bar such as ██████░░░░. */
export function progressBar(value: number, max: number, width = 10): string {
  const ratio = max <= 0 ? 0 : Math.min(1, Math.max(0, value / max))
  const filled = Math.round(ratio * width)
  return `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`
}

/** Deterministic compatibility score (0-100); the pair order does not matter. */
export function shipScore(nameA: string, nameB: string): number {
  const pair = [nameA.trim().toLowerCase(), nameB.trim().toLowerCase()].sort()
  return hashString(pair.join('+')) % 101
}

const COMMENTS: Array<{ min: number; text: string }> = [
  { min: 90, text: 'Perfect match! 💍' },
  { min: 70, text: 'Great chemistry! ❤️' },
  { min: 50, text: 'There is real potential. 😊' },
  { min: 30, text: 'Could work with some effort. 🤔' },
  { min: 10, text: 'Rough match. 💔' },
  { min: 0, text: 'Not meant to be. 🚫' },
]

function commentFor(score: number): string {
  return COMMENTS.find((entry) => score >= entry.min)?.text ?? COMMENTS[COMMENTS.length - 1]!.text
}

function splitNames(args: string[]): [string, string] | null {
  if (args.length < 2) return null
  const midpoint = Math.ceil(args.length / 2)
  return [args.slice(0, midpoint).join(' '), args.slice(midpoint).join(' ')]
}

export const shipCommand: Command = {
  name: 'ship',
  aliases: ['love'],
  category: 'utility',
  description: 'Calculate a compatibility score between two names.',
  usage: USAGE,
  cooldown: 2,
  async run(ctx) {
    const names = splitNames(ctx.args)
    if (!names) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const [nameA, nameB] = names
    const score = shipScore(nameA, nameB)
    await ctx.reply(
      `💘 *Ship*\n${nameA} + ${nameB} = *${score}%*\n${progressBar(score, 100)}\n${commentFor(score)}`,
    )
  },
}
