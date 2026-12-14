import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { backupCommand } from '../../src/commands/owner/backup.js'
import { blockCommand } from '../../src/commands/owner/block.js'
import { chatsCommand } from '../../src/commands/owner/chats.js'
import { disableCommand } from '../../src/commands/owner/disable.js'
import { enableCommand } from '../../src/commands/owner/enable.js'
import { exportCommand } from '../../src/commands/owner/export.js'
import { joinCommand } from '../../src/commands/owner/join.js'
import { leaveCommand } from '../../src/commands/owner/leave.js'
import { logsCommand } from '../../src/commands/owner/logs.js'
import { restartCommand } from '../../src/commands/owner/restart.js'
import { unblockCommand } from '../../src/commands/owner/unblock.js'
import { usersCommand } from '../../src/commands/owner/users.js'
import { pingCommand } from '../../src/commands/general/ping.js'
import { createContextHarness } from '../fixtures/context.js'

const originalCwd = process.cwd()
const tempDirs: string[] = []

afterEach(async () => {
  process.chdir(originalCwd)
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) await rm(dir, { recursive: true, force: true })
  }
})

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'zirconium-owner-'))
  tempDirs.push(dir)
  return dir
}

describe('/chats and /users', () => {
  it('lists chats with jid, type and updated time, honoring the limit', async () => {
    const { ctx, replies, db } = createContextHarness({ command: chatsCommand })
    ctx.db.chats.getOrCreate('other@s.whatsapp.net', 'dm', ctx.now() + 5)

    await chatsCommand.run(ctx)
    expect(replies[0]).toContain('*Chats*')
    expect(replies[0]).toContain(ctx.chat.jid)
    expect(replies[0]).toContain('other@s.whatsapp.net')
    expect(replies[0]).toContain('[dm]')

    ctx.args = ['1']
    await chatsCommand.run(ctx)
    expect(replies[1]).toContain('showing 1')
    db.close()
  })

  it('lists users with jid and name', async () => {
    const { ctx, replies, db } = createContextHarness({ command: usersCommand })
    ctx.db.users.upsert('628111@s.whatsapp.net', 'Alice', ctx.now())
    ctx.db.users.upsert('628222@s.whatsapp.net', null, ctx.now())

    await usersCommand.run(ctx)
    expect(replies[0]).toContain('628111@s.whatsapp.net - Alice')
    expect(replies[0]).toContain('628222@s.whatsapp.net')
    db.close()
  })

  it('honors the users limit', async () => {
    const { ctx, replies, db } = createContextHarness({ command: usersCommand })
    ctx.db.users.upsert('a@s.whatsapp.net', 'A', ctx.now())
    ctx.db.users.upsert('b@s.whatsapp.net', 'B', ctx.now() + 1)

    ctx.args = ['1']
    await usersCommand.run(ctx)
    expect(replies[0]).toContain('showing 1')
    db.close()
  })
})

describe('/backup', () => {
  it('rejects an in-memory database', async () => {
    const { ctx, replies, db } = createContextHarness({ command: backupCommand })
    ctx.config.databasePath = ':memory:'

    await backupCommand.run(ctx)
    expect(replies[0]).toContain('not available')
    db.close()
  })

  it('copies the database into data/backups in the current directory', async () => {
    const dir = await makeTempDir()
    const source = join(dir, 'source.db')
    await writeFile(source, 'sqlite-bytes')
    process.chdir(dir)

    const { ctx, replies, db } = createContextHarness({ command: backupCommand, clockStart: 12_000 })
    ctx.config.databasePath = source

    await backupCommand.run(ctx)

    const target = join('data', 'backups', 'backup-12.db')
    expect(existsSync(target)).toBe(true)
    expect(await readFile(target, 'utf8')).toBe('sqlite-bytes')
    expect(replies[0]).toContain(target)
    db.close()
  })
})

describe('/export', () => {
  it('sends the transcript as a text document', async () => {
    const { ctx, whatsapp, replies, db } = createContextHarness({ command: exportCommand })
    ctx.db.messages.add('m1', '628111@s.whatsapp.net', 'user', 'hello there', 2, ctx.now())
    ctx.db.messages.add('m2', '628111@s.whatsapp.net', 'assistant', 'hi!', 1, ctx.now() + 1)
    ctx.args = ['628111@s.whatsapp.net']

    await exportCommand.run(ctx)

    const call = whatsapp.calls.find((entry) => entry.method === 'sendMedia')
    expect(call).toBeDefined()
    expect(call?.args[0]).toBe(ctx.chat.jid)
    const media = call?.args[1] as { kind: string; buffer: Buffer; mimetype?: string; fileName?: string }
    expect(media.kind).toBe('document')
    expect(media.mimetype).toBe('text/plain')
    expect(media.fileName).toBe('chat-628111_s.whatsapp.net.txt')
    expect(media.buffer.toString('utf8')).toContain('hello there')
    expect(replies[0]).toContain('Exported 2 message(s)')
    db.close()
  })

  it('replies when the chat has no messages', async () => {
    const { ctx, whatsapp, replies, db } = createContextHarness({ command: exportCommand })
    ctx.args = ['628999@s.whatsapp.net']

    await exportCommand.run(ctx)
    expect(replies[0]).toContain('No messages found')
    expect(whatsapp.calls.some((entry) => entry.method === 'sendMedia')).toBe(false)
    db.close()
  })

  it('shows usage without a jid', async () => {
    const { ctx, replies, db } = createContextHarness({ command: exportCommand })
    await exportCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
    db.close()
  })
})

describe('/enable and /disable', () => {
  it('persists command state and resolves aliases through the registry', async () => {
    const { ctx, replies, db } = createContextHarness({
      command: disableCommand,
      commands: [disableCommand, enableCommand, pingCommand],
      args: ['ping'],
    })

    await disableCommand.run(ctx)
    expect(ctx.db.commandState.isEnabled('ping')).toBe(false)
    expect(replies[0]).toContain('/ping disabled')

    ctx.args = ['ping']
    await enableCommand.run(ctx)
    expect(ctx.db.commandState.isEnabled('ping')).toBe(true)
    expect(replies[1]).toContain('/ping enabled')
    db.close()
  })

  it('rejects unknown commands', async () => {
    const { ctx, replies, db } = createContextHarness({ command: disableCommand, args: ['nope'] })
    await disableCommand.run(ctx)
    expect(replies[0]).toContain('Unknown command')
    db.close()
  })
})

describe('/restart', () => {
  it('calls the restart hook', async () => {
    const { ctx, replies, db } = createContextHarness({ command: restartCommand })
    let calls = 0
    ctx.restart = () => {
      calls += 1
    }

    await restartCommand.run(ctx)
    expect(calls).toBe(1)
    expect(replies[0]).toContain('Restarting')
    db.close()
  })

  it('explains when restart is unavailable', async () => {
    const { ctx, replies, db } = createContextHarness({ command: restartCommand })
    await restartCommand.run(ctx)
    expect(replies[0]).toContain('not available')
    db.close()
  })
})

describe('/block and /unblock', () => {
  it('normalizes phone numbers before blocking', async () => {
    const { ctx, whatsapp, replies, db } = createContextHarness({
      command: blockCommand,
      args: ['+62 812-3456-7890'],
    })

    await blockCommand.run(ctx)
    expect(whatsapp.calls).toContainEqual({
      method: 'updateBlockStatus',
      args: ['6281234567890@s.whatsapp.net', 'block'],
    })
    expect(replies[0]).toContain('6281234567890@s.whatsapp.net')
    db.close()
  })

  it('strips the device suffix when unblocking a jid', async () => {
    const { ctx, whatsapp, db } = createContextHarness({
      command: unblockCommand,
      args: ['628123:4@s.whatsapp.net'],
    })

    await unblockCommand.run(ctx)
    expect(whatsapp.calls).toContainEqual({
      method: 'updateBlockStatus',
      args: ['628123@s.whatsapp.net', 'unblock'],
    })
    db.close()
  })

  it('rejects empty input', async () => {
    const { ctx, replies, db } = createContextHarness({ command: blockCommand })
    await blockCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
    db.close()
  })
})

describe('/join', () => {
  it('extracts the code from an invite link', async () => {
    const { ctx, whatsapp, replies, db } = createContextHarness({
      command: joinCommand,
      args: ['https://chat.whatsapp.com/ABC123xyz'],
    })

    await joinCommand.run(ctx)
    expect(whatsapp.calls).toContainEqual({ method: 'joinGroup', args: ['ABC123xyz'] })
    expect(replies[0]).toContain('joined@g.us')
    db.close()
  })

  it('accepts a raw code', async () => {
    const { ctx, whatsapp, db } = createContextHarness({
      command: joinCommand,
      args: ['RAWCODE99'],
    })

    await joinCommand.run(ctx)
    expect(whatsapp.calls).toContainEqual({ method: 'joinGroup', args: ['RAWCODE99'] })
    db.close()
  })

  it('rejects invalid input', async () => {
    const { ctx, replies, db } = createContextHarness({ command: joinCommand, args: ['not a link!'] })
    await joinCommand.run(ctx)
    expect(replies[0]).toContain('Invalid invite')
    db.close()
  })
})

describe('/leave', () => {
  it('leaves the current group', async () => {
    const { ctx, whatsapp, db } = createContextHarness({
      command: leaveCommand,
      message: { chatJid: '120363@g.us', isGroup: true },
    })

    await leaveCommand.run(ctx)
    expect(whatsapp.calls).toContainEqual({ method: 'leaveGroup', args: ['120363@g.us'] })
    db.close()
  })

  it('refuses outside a group', async () => {
    const { ctx, whatsapp, replies, db } = createContextHarness({ command: leaveCommand })
    await leaveCommand.run(ctx)
    expect(replies[0]).toContain('only be used in a group')
    expect(whatsapp.calls.some((entry) => entry.method === 'leaveGroup')).toBe(false)
    db.close()
  })
})

describe('/logs', () => {
  it('changes the logger level', async () => {
    const { ctx, replies, db } = createContextHarness({ command: logsCommand, args: ['debug'] })

    await logsCommand.run(ctx)
    expect(ctx.logger.level).toBe('debug')
    expect(replies[0]).toContain('debug')
    db.close()
  })

  it('rejects invalid levels', async () => {
    const { ctx, replies, db } = createContextHarness({ command: logsCommand, args: ['loud'] })
    await logsCommand.run(ctx)
    expect(replies[0]).toContain('Invalid log level')
    db.close()
  })
})
