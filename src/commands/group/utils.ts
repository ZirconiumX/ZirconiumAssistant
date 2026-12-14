import { normalizeJid } from '../../core/jid.js'
import type { GroupInfo, GroupParticipant } from '../../whatsapp/types.js'
import type { CommandContext } from '../types.js'

/**
 * Resolves the target JID of a group command: the first mentioned user, the
 * sender of the quoted message, or the first argument (a JID or phone number).
 */
export function resolveTarget(ctx: CommandContext): string {
  const mention = ctx.message.mentions[0]
  if (mention) return mention
  if (ctx.message.quotedSenderJid) return ctx.message.quotedSenderJid
  return normalizeJid(ctx.args[0] ?? '')
}

/** Loads info for the current group, replying with an error when unavailable. */
export async function loadGroupInfo(ctx: CommandContext): Promise<GroupInfo | undefined> {
  const info = await ctx.whatsapp.getGroupInfo(ctx.chat.jid)
  if (!info) {
    await ctx.reply("I couldn't load this group's information. Make sure this is a group and try again.")
    return undefined
  }
  return info
}

/** True when one of the bot's own JIDs is an admin in the group. */
export function isBotAdmin(info: GroupInfo, botJids: string[]): boolean {
  return info.participants.some(
    (participant) =>
      botJids.includes(participant.id) &&
      (participant.admin === 'admin' || participant.admin === 'superadmin'),
  )
}

/** Ensures the bot is a group admin, replying with an error when it is not. */
export async function requireBotAdmin(ctx: CommandContext, info: GroupInfo): Promise<boolean> {
  if (!isBotAdmin(info, ctx.whatsapp.getBotJids())) {
    await ctx.reply('I need to be a group admin to do that.')
    return false
  }
  return true
}

/** True when the sender is an admin in the group, or the bot owner. */
export function isSenderAdmin(info: GroupInfo, senderJid: string, isOwner: boolean): boolean {
  if (isOwner) return true
  const participant = info.participants.find((member) => member.id === senderJid)
  return participant?.admin === 'admin' || participant?.admin === 'superadmin'
}

/** Ensures the sender is a group admin or the bot owner. */
export async function requireSenderAdmin(ctx: CommandContext, info: GroupInfo): Promise<boolean> {
  if (!isSenderAdmin(info, ctx.message.senderJid, ctx.isOwner)) {
    await ctx.reply('Only group admins can do that.')
    return false
  }
  return true
}

/** Finds a participant by JID. */
export function findParticipant(info: GroupInfo, jid: string): GroupParticipant | undefined {
  return info.participants.find((participant) => participant.id === jid)
}

/** Short display form of a JID: `628123@s.whatsapp.net` becomes `628123`. */
export function displayJid(jid: string): string {
  return jid.split('@')[0] ?? jid
}

/** Formats a participant as `@number` with an admin marker. */
export function formatParticipant(participant: GroupParticipant): string {
  const label = `@${displayJid(participant.id)}`
  if (participant.admin === 'superadmin') return `${label} (superadmin)`
  if (participant.admin === 'admin') return `${label} (admin)`
  return label
}

/**
 * Arguments that follow the target, for commands like /warn that accept an
 * optional reason. Drops the leading token when it is the mention or JID used
 * as the target.
 */
export function argsAfterTarget(ctx: CommandContext, target: string): string[] {
  const rest = [...ctx.args]
  const first = rest[0]
  if (first === undefined) return rest
  if (first.startsWith('@') || normalizeJid(first) === target) rest.shift()
  return rest
}
