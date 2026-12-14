import { describe, expect, it } from 'vitest'
import { pingCommand } from '../../src/commands/general/ping.js'
import { compose } from '../../src/commands/middleware/index.js'
import { permissionMiddleware } from '../../src/commands/middleware/permission.js'
import { createRegistry } from '../../src/commands/registry.js'
import type { Command, CommandContext } from '../../src/commands/types.js'
import { loadConfig } from '../../src/config.js'
import { createFixedClock } from '../../src/core/clock.js'
import { CommandError } from '../../src/core/errors.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { ChatQueue } from '../../src/pipeline/queue.js'
import { MessageRouter } from '../../src/pipeline/router.js'
import { PendingActionStore } from '../../src/ai/pending-actions.js'
import { createFakeWhatsAppActions } from '../fixtures/whatsapp.js'
import type { InternalMessage } from '../../src/whatsapp/types.js'
import { makeCommand, makeMessage } from '../fixtures/context.js'

const OWNER_JID = '628999@s.whatsapp.net'
const CHAT_JID = '628111@s.whatsapp.net'

function setup(options: {
  commands?: Command[]
  onPlainMessage?: (message: InternalMessage) => Promise<void>
  onInteractive?: (message: InternalMessage) => Promise<void>
} = {}) {
  const logger = silentLogger()
  const clock = createFixedClock(10_000)
  const db = openDatabase(':memory:', logger)
  const repos = createRepositories(db)
  const registry = createRegistry(options.commands ?? [pingCommand])
  const queue = new ChatQueue()
  const replies: Array<{ jid: string; text: string }> = []
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr' })

  const router = new MessageRouter({
    config,
    registry,
    repos,
    queue,
    logger,
    clock,
    bot: { name: 'TestBot', version: '0.0.0', startedAt: 0, prefix: '/' },
    reply: async (message, text) => {
      replies.push({ jid: message.chatJid, text })
    },
    sendTo: async (jid, text) => {
      replies.push({ jid, text })
    },
    pendingActions: new PendingActionStore(),
    whatsapp: createFakeWhatsAppActions(),
    isOwnerJid: (jid) => jid === OWNER_JID,
    middleware: compose([
      permissionMiddleware,
      async (ctx: CommandContext) => {
        await ctx.command.run(ctx)
      },
    ]),
    onPlainMessage: options.onPlainMessage,
    onInteractive: options.onInteractive,
  })

  return { router, replies, repos, db }
}

describe('MessageRouter', () => {
  it('dispatches a command and sends the reply to the originating chat', async () => {
    const { router, replies } = setup()

    await router.handle(makeMessage({ text: '/ping', receivedAt: 9_000 }))

    expect(replies).toHaveLength(1)
    expect(replies[0]?.jid).toBe(CHAT_JID)
    expect(replies[0]?.text).toContain('Pong!')
  })

  it('ignores unknown commands', async () => {
    const { router, replies } = setup()
    await router.handle(makeMessage({ text: '/does-not-exist' }))
    expect(replies).toEqual([])
  })

  it('ignores plain messages when AI mode is off', async () => {
    const seen: string[] = []
    const { router } = setup({
      onPlainMessage: async (message) => {
        seen.push(message.text ?? '')
      },
    })

    await router.handle(makeMessage({ text: 'hello' }))
    expect(seen).toEqual([])
  })

  it('routes plain messages to the AI handler when AI mode is on', async () => {
    const seen: string[] = []
    const { router, repos } = setup({
      onPlainMessage: async (message) => {
        seen.push(message.text ?? '')
      },
    })

    repos.chats.getOrCreate(CHAT_JID, 'dm', 0)
    repos.chats.setAiMode(CHAT_JID, true, 0)

    await router.handle(makeMessage({ text: 'hello' }))
    expect(seen).toEqual(['hello'])
  })

  it('rejects owner commands from non-owners', async () => {
    let ran = false
    const command = makeCommand({
      name: 'owner-cmd',
      permission: 'owner',
      run: async () => {
        ran = true
      },
    })
    const { router, replies } = setup({ commands: [command] })

    await router.handle(makeMessage({ text: '/owner-cmd', senderJid: CHAT_JID }))
    expect(ran).toBe(false)
    expect(replies[0]?.text).toContain('owner')
  })

  it('runs owner commands for the owner', async () => {
    let ran = false
    const command = makeCommand({
      name: 'owner-cmd',
      permission: 'owner',
      run: async () => {
        ran = true
      },
    })
    const { router } = setup({ commands: [command] })

    await router.handle(makeMessage({ text: '/owner-cmd', senderJid: OWNER_JID }))
    expect(ran).toBe(true)
  })

  it('recognizes the owner through their alternative identity', async () => {
    let ran = false
    const command = makeCommand({
      name: 'owner-cmd',
      permission: 'owner',
      run: async () => {
        ran = true
      },
    })
    const { router } = setup({ commands: [command] })

    await router.handle(
      makeMessage({ text: '/owner-cmd', senderJid: '111@lid', senderAltJid: OWNER_JID }),
    )
    expect(ran).toBe(true)
  })

  it('routes interactive replies to the interactive handler without parsing their text', async () => {
    const seen: string[] = []
    const { router, replies } = setup({
      onInteractive: async (message) => {
        seen.push(message.interactive?.id ?? '')
      },
    })

    await router.handle(
      makeMessage({
        text: '/ping',
        interactive: { type: 'template', id: 'pa:confirm:token', text: '/ping' },
      }),
    )

    expect(seen).toEqual(['pa:confirm:token'])
    expect(replies).toEqual([])
  })

  it('reports CommandError messages to the user', async () => {
    const command = makeCommand({
      name: 'fails',
      run: async () => {
        throw new CommandError('Nothing to do.')
      },
    })
    const { router, replies } = setup({ commands: [command] })

    await router.handle(makeMessage({ text: '/fails' }))
    expect(replies[0]?.text).toBe('Nothing to do.')
  })

  it('hides unexpected errors behind a generic message', async () => {
    const command = makeCommand({
      name: 'explodes',
      run: async () => {
        throw new Error('secret internals')
      },
    })
    const { router, replies } = setup({ commands: [command] })

    await router.handle(makeMessage({ text: '/explodes' }))
    expect(replies[0]?.text).not.toContain('secret internals')
    expect(replies[0]?.text).toContain('Something went wrong')
  })

  it('rejects oversized command input', async () => {
    const { router, replies } = setup()
    await router.handle(makeMessage({ text: `/${'a'.repeat(5000)}` }))
    expect(replies[0]?.text).toContain('too long')
  })
})
