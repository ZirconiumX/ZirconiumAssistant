import type { Command } from '../types.js'

const USAGE = '/github <owner/repo> (e.g. /github facebook/react)'
const TIMEOUT_MS = 10_000
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

interface GitHubRepository {
  full_name?: string
  description?: string | null
  stargazers_count?: number
  language?: string | null
  html_url?: string
}

export const githubCommand: Command = {
  name: 'github',
  aliases: ['repo'],
  category: 'utility',
  description: 'Show details about a GitHub repository.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const repository = ctx.args[0]?.trim()
    if (!repository) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }
    if (!REPOSITORY_PATTERN.test(repository)) {
      await ctx.reply(`Invalid repository *${repository}*. Use the owner/repo format, e.g. facebook/react.`)
      return
    }

    try {
      const response = await fetch(`https://api.github.com/repos/${repository}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          accept: 'application/vnd.github+json',
          'user-agent': 'ZirconiumAssistant',
        },
      })
      if (response.status === 404) {
        await ctx.reply(`GitHub repository *${repository}* was not found.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as GitHubRepository
      const lines = [
        `🐙 *${data.full_name ?? repository}*`,
        data.description ?? 'No description.',
        `⭐ ${data.stargazers_count ?? 0} stars · ${data.language ?? 'unknown language'}`,
      ]
      if (data.html_url) lines.push(data.html_url)
      await ctx.reply(lines.join('\n'))
    } catch {
      await ctx.reply(`Could not load GitHub repository *${repository}* right now. Try again later.`)
    }
  },
}
