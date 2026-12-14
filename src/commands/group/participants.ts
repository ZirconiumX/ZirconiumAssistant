import type { Command } from '../types.js'
import { formatParticipant, loadGroupInfo } from './utils.js'

const MAX_LISTED = 50

export const participantsCommand: Command = {
  name: 'participants',
  aliases: ['members', 'memberlist'],
  category: 'group',
  scope: ['group'],
  description: 'List the members of this group.',
  async run(ctx) {
    const info = await loadGroupInfo(ctx)
    if (!info) return
    const members = info.participants
    if (members.length === 0) {
      await ctx.reply('This group has no members.')
      return
    }
    const lines = [`*Members* (${members.length})`]
    for (const member of members.slice(0, MAX_LISTED)) lines.push(`- ${formatParticipant(member)}`)
    if (members.length > MAX_LISTED) lines.push(`... and ${members.length - MAX_LISTED} more.`)
    await ctx.reply(lines.join('\n'))
  },
}
