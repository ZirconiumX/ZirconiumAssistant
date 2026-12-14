import type { Command } from '../types.js'

const USAGE = '/npm <package> (e.g. /npm zod)'
const TIMEOUT_MS = 10_000
const PACKAGE_PATTERN = /^(@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+$/

interface NpmPackage {
  name?: string
  version?: string
  description?: string
}

function packagePath(name: string): string {
  if (!name.startsWith('@')) return encodeURIComponent(name)
  return name
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')
}

export const npmCommand: Command = {
  name: 'npm',
  aliases: ['package'],
  category: 'utility',
  description: 'Show the latest version of an npm package.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const packageName = ctx.args[0]?.trim()
    if (!packageName) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }
    if (!PACKAGE_PATTERN.test(packageName)) {
      await ctx.reply(`Invalid package name *${packageName}*.`)
      return
    }

    try {
      const response = await fetch(
        `https://registry.npmjs.org/${packagePath(packageName)}/latest`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (response.status === 404) {
        await ctx.reply(`npm package *${packageName}* was not found.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as NpmPackage
      const lines = [
        `📦 *${data.name ?? packageName}* v${data.version ?? 'unknown'}`,
        data.description ?? 'No description.',
        `https://www.npmjs.com/package/${packageName}`,
      ]
      await ctx.reply(lines.join('\n'))
    } catch {
      await ctx.reply(`Could not load npm package *${packageName}* right now. Try again later.`)
    }
  },
}
