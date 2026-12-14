import { describe, expect, it } from 'vitest'
import { addmemberCommand } from '../../src/commands/group/addmember.js'
import { demoteCommand } from '../../src/commands/group/demote.js'
import { groupdescCommand } from '../../src/commands/group/groupdesc.js'
import { groupnameCommand } from '../../src/commands/group/groupname.js'
import { muteCommand } from '../../src/commands/group/mute.js'
import { promoteCommand } from '../../src/commands/group/promote.js'
import { revokeCommand } from '../../src/commands/group/revoke.js'
import { unmuteCommand } from '../../src/commands/group/unmute.js'
import { warningsCommand } from '../../src/commands/group/warnings.js'
import { compose } from '../../src/commands/middleware/index.js'
import { scopeMiddleware } from '../../src/commands/middleware/scope.js'
import type { Command } from '../../src/commands/types.js'
import type { GroupInfo } from '../../src/whatsapp/types.js'
import { createContextHarness, makeCommand } from '../fixtures/context.js'
import type { FakeWhatsAppActions } from '../fixtures/whatsapp.js'

const GROUP = '120363000000000000@g.us'
const DM = '628999@s.whatsapp.net'
const BOT = '628000@s.whatsapp.net'
const ADMIN = '628111@s.whatsapp.net'
const MEMBER = '628222@s.whatsapp.net'
const OTHER = '628333@s.whatsapp.net'
const LID = '111@lid'

function makeGroupInfo(overrides: Partial<GroupInfo> = {}): GroupInfo {
  return {
    subject: 'Test Group',
    description: null,
    announce: false,
    participants: [
      { id: BOT, admin: 'admin' },
      { id: ADMIN, admin: 'superadmin' },
      { id: MEMBER, admin: null },
      { id: OTHER, admin: null },
    ],
    ...overrides,
  }
}

interface HarnessOptions {
  command: Command
  info?: GroupInfo | undefined
  senderJid?: string
  senderAltJid?: string
  isOwner?: boolean
  args?: string[]
  mentions?: string[]
  isGroup?: boolean
}

function harness(options: HarnessOptions) {
  return createContextHarness({
    command: options.command,
    isOwner: options.isOwner,
    args: options.args,
    groupInfo: {
      groupInfo: 'info' in options ? options.info : makeGroupInfo(),
      botJids: [BOT],
    },
    message: {
      chatJid: options.isGroup === false ? DM : GROUP,
      isGroup: options.isGroup ?? true,
      senderJid: options.senderJid ?? ADMIN,
      ...(options.senderAltJid ? { senderAltJid: options.senderAltJid } : {}),
      mentions: options.mentions ?? [],
    },
  })
}

function callsOf(whatsapp: FakeWhatsAppActions, method: string): unknown[][] {
  return whatsapp.calls.filter((call) => call.method === method).map((call) => call.args)
}

describe('group mutation guards', () => {
  it('rejects /promote from a regular member', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: promoteCommand,
      senderJid: MEMBER,
      mentions: [MEMBER],
    })
    await promoteCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('rejects /demote from a regular member', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: demoteCommand,
      senderJid: MEMBER,
      mentions: [ADMIN],
    })
    await demoteCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('rejects /addmember from a regular member', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: addmemberCommand,
      senderJid: MEMBER,
      args: ['628777'],
    })
    await addmemberCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('rejects /groupname from a regular member', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: groupnameCommand,
      senderJid: MEMBER,
      args: ['Hacked'],
    })
    await groupnameCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(whatsapp, 'updateGroupSubject')).toHaveLength(0)
  })

  it('rejects /groupdesc from a regular member', async () => {
    const { ctx, whatsapp, replies } = harness({
      command: groupdescCommand,
      senderJid: MEMBER,
      args: ['Hacked'],
    })
    await groupdescCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(whatsapp, 'updateGroupDescription')).toHaveLength(0)
  })

  it('rejects /mute and /unmute from a regular member', async () => {
    for (const command of [muteCommand, unmuteCommand]) {
      const { ctx, whatsapp, replies } = harness({ command, senderJid: MEMBER })
      await command.run(ctx)

      expect(replies[0]).toBe('Only group admins can do that.')
      expect(callsOf(whatsapp, 'updateGroupSetting')).toHaveLength(0)
    }
  })

  it('rejects /revoke from a regular member and allows an admin', async () => {
    const denied = harness({ command: revokeCommand, senderJid: MEMBER })
    await revokeCommand.run(denied.ctx)
    expect(denied.replies[0]).toBe('Only group admins can do that.')
    expect(callsOf(denied.whatsapp, 'revokeGroupInviteCode')).toHaveLength(0)

    const allowed = harness({ command: revokeCommand })
    await revokeCommand.run(allowed.ctx)
    expect(callsOf(allowed.whatsapp, 'revokeGroupInviteCode')).toEqual([[GROUP]])
    expect(allowed.replies[0]).toContain('NEW-INVITE-CODE')
  })

  it('lets the bot owner bypass the sender-admin check', async () => {
    const { ctx, whatsapp } = harness({
      command: promoteCommand,
      senderJid: MEMBER,
      isOwner: true,
      mentions: [OTHER],
    })
    await promoteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [OTHER], 'promote']])
  })

  it('still requires the bot to be an admin', async () => {
    const info = makeGroupInfo({
      participants: [
        { id: BOT, admin: null },
        { id: ADMIN, admin: 'superadmin' },
      ],
    })
    const { ctx, whatsapp, replies } = harness({
      command: promoteCommand,
      info,
      mentions: [MEMBER],
    })
    await promoteCommand.run(ctx)

    expect(replies[0]).toBe('I need to be a group admin to do that.')
    expect(callsOf(whatsapp, 'updateGroupParticipants')).toHaveLength(0)
  })

  it('matches the sender through the alternative LID identity', async () => {
    const info = makeGroupInfo({
      participants: [
        { id: BOT, admin: 'admin' },
        { id: ADMIN, altId: LID, admin: 'admin' },
        { id: MEMBER, admin: null },
      ],
    })
    const { ctx, whatsapp } = harness({
      command: promoteCommand,
      info,
      senderJid: LID,
      mentions: [MEMBER],
    })
    await promoteCommand.run(ctx)

    expect(callsOf(whatsapp, 'updateGroupParticipants')).toEqual([[GROUP, [MEMBER], 'promote']])
  })
})

describe('/warnings visibility', () => {
  it('lets a member read their own warnings without loading group info', async () => {
    const { ctx, whatsapp, replies } = harness({ command: warningsCommand, senderJid: MEMBER })
    ctx.db.warnings.add(GROUP, MEMBER, 'spam', 1)
    await warningsCommand.run(ctx)

    expect(replies[0]).toContain('Warnings for @628222')
    expect(callsOf(whatsapp, 'getGroupInfo')).toHaveLength(0)
  })

  it('hides other members’ warnings from regular members', async () => {
    const { ctx, replies } = harness({
      command: warningsCommand,
      senderJid: MEMBER,
      mentions: [OTHER],
    })
    ctx.db.warnings.add(GROUP, OTHER, 'secret reason', 1)
    await warningsCommand.run(ctx)

    expect(replies[0]).toBe('Only group admins can do that.')
  })

  it('lets admins read another member’s warnings', async () => {
    const { ctx, replies } = harness({
      command: warningsCommand,
      mentions: [OTHER],
    })
    ctx.db.warnings.add(GROUP, OTHER, 'visible reason', 1)
    await warningsCommand.run(ctx)

    expect(replies[0]).toContain('visible reason')
  })
})

describe('scope middleware', () => {
  async function run(command: Command, isGroup: boolean) {
    const { ctx, replies } = harness({ command, isGroup })
    let ran = false
    await compose([
      scopeMiddleware,
      async () => {
        ran = true
      },
    ])(ctx)
    return { ran, replies }
  }

  it('rejects group-only commands in direct messages', async () => {
    const { ran, replies } = await run(muteCommand, false)
    expect(ran).toBe(false)
    expect(replies[0]).toBe('This command can only be used in groups.')
  })

  it('allows group-only commands in groups', async () => {
    const { ran } = await run(muteCommand, true)
    expect(ran).toBe(true)
  })

  it('rejects dm-only commands in groups', async () => {
    const command = makeCommand({ name: 'dm-only', scope: ['dm'] })
    const { ran, replies } = await run(command, true)
    expect(ran).toBe(false)
    expect(replies[0]).toBe('This command can only be used in direct messages.')
  })

  it('lets commands without a scope run everywhere', async () => {
    const command = makeCommand({ name: 'anywhere' })
    expect((await run(command, true)).ran).toBe(true)
    expect((await run(command, false)).ran).toBe(true)
  })
})
