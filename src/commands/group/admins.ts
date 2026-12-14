import type { Command } from '../types.js'
import { formatParticipant, loadGroupInfo } from './utils.js'

const MAX_LISTED = 50

export const adminsCommand: Command = {
  name: 'admins',
  aliases: ['adminlist'],
  category: 'group',
  scope: ['group'],
  description: 'List the admins of this group.',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    const admins = info.participants.filter((participant) => participant.admin)
    if (admins.length === 0) {
      await ctx.reply('This group has no admins.')
      return
    }
    const lines = [`*Admins* (${admins.length})`]
    for (const admin of admins.slice(0, MAX_LISTED)) lines.push(`- ${formatParticipant(admin)}`)
    if (admins.length > MAX_LISTED) lines.push(`... and ${admins.length - MAX_LISTED} more.`)
    await ctx.reply(lines.join('\n'))
  },
}
