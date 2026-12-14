import { describe, expect, it } from 'vitest'
import { addmemberCommand } from '../../src/commands/group/addmember.js'
import { adminsCommand } from '../../src/commands/group/admins.js'
import { demoteCommand } from '../../src/commands/group/demote.js'
import { groupdescCommand } from '../../src/commands/group/groupdesc.js'
import { groupinfoCommand } from '../../src/commands/group/groupinfo.js'
import { grouplinkCommand } from '../../src/commands/group/grouplink.js'
import { groupnameCommand } from '../../src/commands/group/groupname.js'
import { kickCommand } from '../../src/commands/group/kick.js'
import { muteCommand } from '../../src/commands/group/mute.js'
import { participantsCommand } from '../../src/commands/group/participants.js'
import { promoteCommand } from '../../src/commands/group/promote.js'
import { resetwarnCommand } from '../../src/commands/group/resetwarn.js'
import { revokeCommand } from '../../src/commands/group/revoke.js'
import { tagallCommand } from '../../src/commands/group/tagall.js'
import { unmuteCommand } from '../../src/commands/group/unmute.js'
import { resolveTarget } from '../../src/commands/group/utils.js'
import { warnCommand } from '../../src/commands/group/warn.js'
import { warningsCommand } from '../../src/commands/group/warnings.js'
import type { Command } from '../../src/commands/types.js'
import type { GroupInfo, GroupParticipant } from '../../src/whatsapp/types.js'
import { createContextHarness } from '../fixtures/context.js'
import type { FakeWhatsAppActions } from '../fixtures/whatsapp.js'

const GROUP = '120363000000000000@g.us'
const BOT = '628000@s.whatsapp.net'
const ADMIN = '628111@s.whatsapp.net'
const MEMBER = '628222@s.whatsapp.net'
const OTHER = '628333@s.whatsapp.net'

function makeGroupInfo(overrides: Partial<GroupInfo> = {}): GroupInfo {
  const participants: GroupParticipant[] = [
    { id: BOT, admin: 'admin' },
    { id: ADMIN, admin: 'superadmin' },
    { id: MEMBER, admin: null },
    { id: OTHER, admin: null },
  ]
  return {
    subject: 'Test Group',
    description: 'A group used by tests',
    announce: false,
    participants,
    ...overrides,
  }
}

function groupMessage(overrides: Record<string, unknown> = {}) {
  return { chatJid: GROUP, isGroup: true, senderJid: ADMIN, ...overrides }
}

interface HarnessOptions {
  command: Command
  info?: GroupInfo | undefined
  botJids?: string[]
  senderJid?: string
  isOwner?: boolean
  args?: string[]
  mentions?: string[]
  quotedSenderJid?: string
}

function harness(options: HarnessOptions) {
  return createContextHarness({
    command: options.command,
    isOwner: options.isOwner,
    args: options.args,
    groupInfo: {
      groupInfo: 'info' in options ? options.info : makeGroupInfo(),
      botJids: options.botJids ?? [BOT],
    },
    message: groupMessage({
      senderJid: options.senderJid ?? ADMIN,
      mentions: options.mentions ?? [],
      ...(options.quotedSenderJid ? { quotedSenderJid: options.quotedSenderJid } : {}),
    }),
  })
}

function callsOf(whatsapp: FakeWhatsAppActions, method: string): unknown[][] {
  return whatsapp.calls.filter((call) => call.method === method).map((call) => call.args)
}

describe('/groupinfo', () => {
  it('shows subject, description, member count, announce mode and bot admin', async () => {
    const { ctx, replies } = harness({ command: groupinfoCommand, info: makeGroupInfo({ announce: true }) })
    await groupinfoCommand.run(ctx)

    const text = replies[0] ?? ''
    expect(text).toContain('*Test Group*')
    expect(text).toContain('Members: 4')
    expect(text).toContain('Announce mode: on')
    expect(text).toContain('Bot is admin: yes')
    expect(text).toContain('A group used by tests')
  })

  it('reports when the group info is unavailable', async () => {
    const { ctx, replies } = harness({ command: groupinfoCommand, info: undefined })
    await groupinfoCommand.run(ctx)

    expect(replies[0]).toContain("couldn't load this group's information")
  })
})

describe('/admins and /participants', () => {
  it('lists only admin members', async () => {
    const { ctx, replies } = harness({ command: adminsCommand })
    await adminsCommand.run(ctx)

    const text = replies[0] ?? ''
    expect(text).toContain('*Admins* (2)')
    expect(text).toContain('@628000')
    expect(text).toContain('@628111 (superadmin)')
    expect(text).not.toContain('@628222')
  })

  it('lists every member', async () => {
    const { ctx, replies } = harness({ command: participantsCommand })
    await participantsCommand.run(ctx)

    const text = replies[0] ?? ''
    expect(text).toContain('*Members* (4)')
    for (const jid of [BOT, ADMIN, MEMBER, OTHER]) {
      expect(text).toContain(`@${jid.split('@')[0]}`)
    }
  })

  it('caps long member lists and notes the truncation', async () => {
    const participants: GroupParticipant[] = Array.from({ length: 55 }, (_, index) => ({
      id: `6281000${index}@s.whatsapp.net`,
      admin: null,
    }))
    const { ctx, replies } = harness({
      command: participantsCommand,
      info: makeGroupInfo({ participants }),
    })
    await participantsCommand.run(ctx)

    expect(replies[0]).toContain('*Members* (55)')
    expect(replies[0]).toContain('... and 5 more.')
  })
})

describe('/tagall', () => {
  it('mentions every member when the sender is an admin', async () => {
    const { ctx, whatsapp } = harness({ command: tagallCommand, args: ['hello', 'all'] })
    await tagallCommand.run(ctx)

    const calls = callsOf(whatsapp, 'sendTextWithMentions')
    expect(calls).toHaveLength(1)
    expect(calls[0]).toEqual([GROUP, 'hello all', [BOT, ADMIN, MEMBER, OTHER]])
  })

  it('rejects non-admins', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: tagallCommand,
      senderJid: MEMBER,
      args: ['hello'],
    })
    await tagallCommand.run(ctx)

    expect(replies[0]).toContain('Only group admins')
    expect(callsOf(whatsapp, 'sendTextWithMentions')).toHaveLength(0)
  })

  it('allows the bot owner', async () => {
    const { ctx, whatsapp } = harness({
      command: tagallCommand,
      senderJid: MEMBER,
      isOwner: true,
    })
    await tagallCommand.run(ctx)

    expect(callsOf(whatsapp, 'sendTextWithMentions')).toHaveLength(1)
  })
})

describe('/kick', () => {
  it('removes the mentioned member', async () => {
    const { ctx, whatsapp } = harness({ command: kickCommand, mentions: [MEMBER] })
    await kickCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [MEMBER], 'remove']])
  })

  it('refuses when the bot is not an admin', async () => {
    const info = makeGroupInfo({
      participants: [
        { id: BOT, admin: null },
        { id: ADMIN, admin: 'superadmin' },
        { id: MEMBER, admin: null },
      ],
    })
    const { ctx, whatsapp, replies } = harness({ command: kickCommand, info, mentions: [MEMBER] })
    await kickCommand.run(ctx)

    expect(replies[0]).toBe('I need to be a group admin to do that.')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('refuses when the sender is not an admin', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: kickCommand,
      senderJid: MEMBER,
      mentions: [OTHER],
    })
    await kickCommand.run(ctx)

    expect(replies[0]).toContain('Only group admins')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('refuses to remove an admin', async () => {
    const { ctx, whatsapp, replies } = harness({ command: kickCommand, mentions: [ADMIN] })
    await kickCommand.run(ctx)

    expect(replies[0]).toContain('is a group admin')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('refuses to remove the bot itself', async () => {
    const { ctx, whatsapp } = harness({ command: kickCommand, mentions: [BOT] })
    await kickCommand.run(ctx)
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('resolves the target from a quoted message', async () => {
    const { ctx, whatsapp } = harness({ command: kickCommand, quotedSenderJid: MEMBER })
    await kickCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [MEMBER], 'remove']])
  })

  it('resolves the target from a phone number argument', async () => {
    const { ctx, whatsapp } = harness({ command: kickCommand, args: ['628222'] })
    await kickCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [MEMBER], 'remove']])
  })
})

describe('target resolution', () => {
  it('prefers mentions over quoted sender and arguments', () => {
    const { ctx } = harness({
      command: kickCommand,
      mentions: [MEMBER],
      quotedSenderJid: OTHER,
      args: ['628999'],
    })
    expect(resolveTarget(ctx)).toBe(MEMBER)
  })

  it('falls back to the quoted sender', () => {
    const { ctx } = harness({ command: kickCommand, quotedSenderJid: OTHER, args: ['628999'] })
    expect(resolveTarget(ctx)).toBe(OTHER)
  })

  it('normalizes the first argument', () => {
    const { ctx } = harness({ command: kickCommand, args: ['62 8999-123'] })
    expect(resolveTarget(ctx)).toBe('628999123@s.whatsapp.net')
  })

  it('returns an empty string when nothing is provided', () => {
    const { ctx } = harness({ command: kickCommand })
    expect(resolveTarget(ctx)).toBe('')
  })
})

describe('/addmember, /promote and /demote', () => {
  it('adds a number', async () => {
    const { ctx, whatsapp } = harness({ command: addmemberCommand, args: ['628444'] })
    await addmemberCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([
      [GROUP, ['628444@s.whatsapp.net'], 'add'],
    ])
  })

  it('requires the bot to be an admin', async () => {
    const info = makeGroupInfo({ participants: [{ id: BOT, admin: null }] })
    const { ctx, whatsapp } = harness({ command: addmemberCommand, info, args: ['628444'] })
    await addmemberCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('promotes a member', async () => {
    const { ctx, whatsapp } = harness({ command: promoteCommand, mentions: [MEMBER] })
    await promoteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [MEMBER], 'promote']])
  })

  it('demotes an admin', async () => {
    const { ctx, whatsapp } = harness({ command: demoteCommand, mentions: [ADMIN] })
    await demoteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [ADMIN], 'demote']])
  })
})

describe('/mute and /unmute', () => {
  it('closes the group', async () => {
    const { ctx, whatsapp } = harness({ command: muteCommand })
    await muteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupSetting')).toEqual([[GROUP, 'announcement']])
  })

  it('opens the group', async () => {
    const { ctx, whatsapp } = harness({ command: unmuteCommand })
    await unmuteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupSetting')).toEqual([[GROUP, 'not_announcement']])
  })

  it('requires the bot to be an admin', async () => {
    const info = makeGroupInfo({
      participants: [
        { id: BOT, admin: null },
        { id: ADMIN, admin: 'superadmin' },
      ],
    })
    const { ctx, whatsapp, replies } = harness({ command: muteCommand, info })
    await muteCommand.run(ctx)

    expect(replies[0]).toBe('I need to be a group admin to do that.')
    expect(callsOf(whatsapp, 'updateGroupSetting')).toHaveLength(0)
  })
})

describe('/groupname and /groupdesc', () => {
  it('updates the subject', async () => {
    const { ctx, whatsapp } = harness({ command: groupnameCommand, args: ['New', 'Name'] })
    await groupnameCommand.run(ctx)
    expect(callsOf(whatsapp, 'updateGroupSubject')).toEqual([[GROUP, 'New Name']])
  })

  it('updates the description', async () => {
    const { ctx, whatsapp } = harness({ command: groupdescCommand, args: ['Hello', 'world'] })
    await groupdescCommand.run(ctx)
    expect(callsOf(whatsapp, 'updateGroupDescription')).toEqual([[GROUP, 'Hello world']])
  })

  it('shows usage when the subject is missing', async () => {
    const { ctx, replies } = harness({ command: groupnameCommand })
    await groupnameCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})

describe('/grouplink and /revoke', () => {
  it('shows the invite link', async () => {
    const { ctx, whatsapp, replies } = harness({ command: grouplinkCommand })
    await grouplinkCommand.run(ctx)

    expect(callsOf(whatsapp, 'getGroupInviteCode')).toEqual([[GROUP]])
    expect(replies[0]).toBe('https://chat.whatsapp.com/INVITE-CODE')
  })

  it('revokes the invite link and shows the new one', async () => {
    const { ctx, whatsapp, replies } = harness({ command: revokeCommand })
    await revokeCommand.run(ctx)

    expect(callsOf(whatsapp, 'revokeGroupInviteCode')).toEqual([[GROUP]])
    expect(replies[0]).toContain('https://chat.whatsapp.com/NEW-INVITE-CODE')
  })

  it('reports a missing invite code', async () => {
    const { ctx, whatsapp, replies } = harness({ command: grouplinkCommand })
    whatsapp.getGroupInviteCode = async () => undefined
    await grouplinkCommand.run(ctx)

    expect(replies[0]).toContain("couldn't get an invite link")
  })
})

describe('/warn, /warnings and /resetwarn', () => {
  it('records a warning with a reason and reports the count', async () => {
    const { ctx } = harness({ command: warnCommand, mentions: [MEMBER], args: ['spamming'] })
    await warnCommand.run(ctx)

    const records = ctx.db.warnings.list(GROUP, MEMBER)
    expect(records).toHaveLength(1)
    expect(records[0]?.reason).toBe('spamming')
  })

  it('strips the target token from the reason', async () => {
    const { ctx } = harness({
      command: warnCommand,
      mentions: [MEMBER],
      args: ['@628222', 'being', 'rude'],
    })
    await warnCommand.run(ctx)

    expect(ctx.db.warnings.list(GROUP, MEMBER)[0]?.reason).toBe('being rude')
  })

  it('rejects non-admins', async () => {
    const { ctx, replies } = harness({
      command: warnCommand,
      senderJid: MEMBER,
      mentions: [OTHER],
    })
    await warnCommand.run(ctx)

    expect(replies[0]).toContain('Only group admins')
    expect(ctx.db.warnings.count(GROUP, OTHER)).toBe(0)
  })

  it('allows the owner', async () => {
    const { ctx } = harness({
      command: warnCommand,
      senderJid: MEMBER,
      isOwner: true,
      mentions: [OTHER],
    })
    await warnCommand.run(ctx)

    expect(ctx.db.warnings.count(GROUP, OTHER)).toBe(1)
  })

  it('warns at the limit after three warnings', async () => {
    const { ctx, replies } = harness({ command: warnCommand, mentions: [MEMBER] })
    await warnCommand.run(ctx)
    await warnCommand.run(ctx)
    await warnCommand.run(ctx)

    expect(replies[2]).toContain('Warning 3/3')
    expect(replies[2]).toContain('warning limit')
  })

  it('lists warnings for the sender by default', async () => {
    const { ctx, replies } = harness({ command: warningsCommand })
    ctx.db.warnings.add(GROUP, ADMIN, 'first', 1)
    ctx.db.warnings.add(GROUP, ADMIN, 'second', 2)
    await warningsCommand.run(ctx)

    expect(replies[0]).toContain('*Warnings for @628111* (2)')
    expect(replies[0]).toContain('1. first')
    expect(replies[0]).toContain('2. second')
  })

  it('says when there are no warnings', async () => {
    const { ctx, replies } = harness({ command: warningsCommand })
    await warningsCommand.run(ctx)
    expect(replies[0]).toContain('has no warnings')
  })

  it('resets warnings as an admin', async () => {
    const { ctx, replies } = harness({ command: resetwarnCommand, mentions: [MEMBER] })
    ctx.db.warnings.add(GROUP, MEMBER, 'one', 1)
    ctx.db.warnings.add(GROUP, MEMBER, 'two', 2)
    await resetwarnCommand.run(ctx)

    expect(replies[0]).toContain('Cleared 2 warnings')
    expect(ctx.db.warnings.count(GROUP, MEMBER)).toBe(0)
  })

  it('rejects resetwarn from non-admins', async () => {
    const { ctx, replies } = harness({
      command: resetwarnCommand,
      senderJid: MEMBER,
      mentions: [OTHER],
    })
    ctx.db.warnings.add(GROUP, OTHER, 'one', 1)
    await resetwarnCommand.run(ctx)

    expect(replies[0]).toContain('Only group admins')
    expect(ctx.db.warnings.count(GROUP, OTHER)).toBe(1)
  })
})
