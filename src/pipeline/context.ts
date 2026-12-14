import type { AiProvider } from '../ai/provider.js'
import type { PendingActionStore } from '../ai/pending-actions.js'
import type { Config } from '../config.js'
import type { Clock } from '../core/clock.js'
import type { Logger } from '../core/logger.js'
import type { Repositories } from '../db/repositories/index.js'
import type { InternalMessage, InteractiveMessage, WhatsAppActions } from '../whatsapp/types.js'
import type { CommandRegistry } from '../commands/registry.js'
import type { BotInfo, Command, CommandContext } from '../commands/types.js'
import type { ParsedCommand } from './parser.js'

export interface ContextDependencies {
  bot: BotInfo
  config: Config
  registry: CommandRegistry
  repos: Repositories
  logger: Logger
  clock: Clock
  reply: (text: string) => Promise<void>
  replyInteractive?: (message: InteractiveMessage) => Promise<string | undefined>
  sendTo: (jid: string, text: string) => Promise<void>
  reload?: () => Promise<void>
  pendingActions: PendingActionStore
  whatsapp: WhatsAppActions
  restart?: () => void
  runAgent?: (message: InternalMessage, prompt: string) => Promise<string>
  isOwnerJid: (jid: string) => boolean
  ai?: AiProvider
}

/**
 * Builds the command context. Ensures the chat and sender rows exist and
 * resolves ownership (messages sent by the bot account itself are treated as
 * owner commands).
 */
export async function buildCommandContext(
  message: InternalMessage,
  command: Command,
  parsed: ParsedCommand,
  deps: ContextDependencies,
): Promise<CommandContext> {
  const now = deps.clock.now()
  const chat = deps.repos.chats.getOrCreate(
    message.chatJid,
    message.isGroup ? 'group' : 'dm',
    now,
    { aiMode: deps.config.aiModeDefault },
  )
  deps.repos.users.upsert(message.senderJid, null, now)

  const isOwner =
    message.fromMe ||
    deps.isOwnerJid(message.senderJid) ||
    (message.senderAltJid !== undefined && deps.isOwnerJid(message.senderAltJid))

  const ctx: CommandContext = {
    message,
    command,
    args: parsed.args,
    flags: parsed.flags,
    isOwner,
    chat,
    bot: deps.bot,
    config: deps.config,
    registry: deps.registry,
    reply: deps.reply,
    sendTo: deps.sendTo,
    pendingActions: deps.pendingActions,
    whatsapp: deps.whatsapp,
    db: deps.repos,
    logger: deps.logger,
    now: () => deps.clock.now(),
  }

  if (deps.ai && command.needsAi) ctx.ai = deps.ai
  if (deps.replyInteractive) ctx.replyInteractive = deps.replyInteractive
  if (deps.reload) ctx.reload = deps.reload
  if (deps.restart) ctx.restart = deps.restart
  if (deps.runAgent) ctx.runAgent = (prompt) => deps.runAgent!(message, prompt)

  return ctx
}
