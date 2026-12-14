import { silentLogger } from '../../src/core/logger.js'
import { createFixedClock, type ControllableClock } from '../../src/core/clock.js'
import { loadConfig } from '../../src/config.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { createRegistry } from '../../src/commands/registry.js'
import { PendingActionStore } from '../../src/ai/pending-actions.js'
import { createFakeWhatsAppActions, type FakeWhatsAppActions, type FakeWhatsAppOptions } from './whatsapp.js'
import type { Command, CommandContext } from '../../src/commands/types.js'
import type { AiProvider } from '../../src/ai/provider.js'
import type { ChatRecord } from '../../src/db/records.js'
import type { InternalMessage, InteractiveMessage } from '../../src/whatsapp/types.js'
import type { DatabaseHandle } from '../../src/db/types.js'

let counter = 0

export function makeMessage(overrides: Partial<InternalMessage> = {}): InternalMessage {
  counter += 1
  return {
    id: `msg-${counter}`,
    chatJid: '628111@s.whatsapp.net',
    senderJid: '628111@s.whatsapp.net',
    isGroup: false,
    fromMe: false,
    text: '/noop',
    hasMedia: false,
    mentions: [],
    timestamp: 0,
    receivedAt: 0,
    ...overrides,
  }
}

export function makeCommand(overrides: Partial<Command> & Pick<Command, 'name'>): Command {
  return {
    category: 'general',
    description: 'Test command.',
    run: async () => {},
    ...overrides,
  }
}

export interface ContextHarness {
  ctx: CommandContext
  chat: ChatRecord
  clock: ControllableClock
  replies: string[]
  sentTo: Array<{ jid: string; text: string }>
  interactive: InteractiveMessage[]
  whatsapp: FakeWhatsAppActions
  db: DatabaseHandle
}

/** Builds a real CommandContext backed by an in-memory database. */
export function createContextHarness(options: {
  command: Command
  message?: Partial<InternalMessage>
  isOwner?: boolean
  clockStart?: number
  args?: string[]
  ai?: AiProvider
  commands?: Command[]
  reload?: () => Promise<void>
  runAgent?: (prompt: string) => Promise<string>
  replyInteractive?: (message: InteractiveMessage) => Promise<string | undefined>
  whatsapp?: FakeWhatsAppActions
  groupInfo?: FakeWhatsAppOptions
}): ContextHarness {
  const clock = createFixedClock(options.clockStart ?? 1000)
  const logger = silentLogger()
  const db = openDatabase(':memory:', logger)
  const repos = createRepositories(db)
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr' })
  const registry = createRegistry(options.commands ?? [options.command])
  const replies: string[] = []
  const sentTo: Array<{ jid: string; text: string }> = []
  const interactive: InteractiveMessage[] = []
  const whatsapp = createFakeWhatsAppActions(options.groupInfo ?? {})
  const message = makeMessage(options.message)
  const chat = repos.chats.getOrCreate(message.chatJid, 'dm', clock.now())

  const ctx: CommandContext = {
    message,
    command: options.command,
    args: options.args ?? [],
    flags: {},
    isOwner: options.isOwner ?? false,
    chat,
    bot: { name: 'TestBot', version: '0.0.0', startedAt: clock.now() - 1000, prefix: '/' },
    config,
    registry,
    reply: async (text) => {
      replies.push(text)
    },
    sendTo: async (jid, text) => {
      sentTo.push({ jid, text })
    },
    pendingActions: new PendingActionStore(),
    whatsapp: options.whatsapp ?? whatsapp,
    db: repos,
    logger,
    now: () => clock.now(),
  }

  if (options.ai) ctx.ai = options.ai
  if (options.reload) ctx.reload = options.reload
  if (options.runAgent) ctx.runAgent = options.runAgent
  if (options.replyInteractive) {
    const send = options.replyInteractive
    ctx.replyInteractive = async (message) => {
      interactive.push(message)
      return send(message)
    }
  }

  return { ctx, chat, clock, replies, sentTo, interactive, whatsapp, db }
}
