import type { AiProvider } from '../ai/provider.js'
import type { PendingActionStore } from '../ai/pending-actions.js'
import type { Config } from '../config.js'
import type { Clock } from '../core/clock.js'
import type { Logger } from '../core/logger.js'
import type { ChatRecord } from '../db/records.js'
import type { Repositories } from '../db/repositories/index.js'
import type { InternalMessage, InteractiveMessage, WhatsAppActions } from '../whatsapp/types.js'
import type { CommandRegistry } from './registry.js'

export type CommandCategory = 'general' | 'utility' | 'group' | 'owner' | 'ai'

export interface BotInfo {
  name: string
  version: string
  startedAt: number
  prefix: string
}

export interface Command {
  name: string
  aliases?: string[]
  category: CommandCategory
  description: string
  usage?: string
  /** Where the command is allowed. Defaults to both direct messages and groups. */
  scope?: Array<'dm' | 'group'>
  /** Defaults to 'user'. */
  permission?: 'user' | 'owner'
  /** Per-user cooldown in seconds. */
  cooldown?: number
  /** When true, the AI provider is injected into the context. */
  needsAi?: boolean
  /** How the agent treats this command: 'confirm' requires user confirmation. Defaults to 'safe'. */
  risk?: 'safe' | 'confirm'
  run(ctx: CommandContext): Promise<void>
}

export interface CommandContext {
  message: InternalMessage
  command: Command
  args: string[]
  flags: Record<string, string>
  isOwner: boolean
  chat: ChatRecord
  bot: BotInfo
  config: Config
  registry: CommandRegistry
  reply(text: string): Promise<void>
  /** Send quick-reply buttons, when the runtime supports it. Returns the message id. */
  replyInteractive?(message: InteractiveMessage): Promise<string | undefined>
  /** Send a message to another chat (used by owner commands such as /broadcast). */
  sendTo(jid: string, text: string): Promise<void>
  /** Reconnect the WhatsApp socket, when the runtime supports it. */
  reload?(): Promise<void>
  /** Pending agent actions awaiting /confirm or /cancel. */
  pendingActions: PendingActionStore
  /** WhatsApp operations available to commands (group management, media, polls...). */
  whatsapp: WhatsAppActions
  /** Requests a process restart, when the runtime supports it. */
  restart?(): void
  /** Runs the AI agent for this message, when AI is configured. */
  runAgent?: (prompt: string) => Promise<string>
  db: Repositories
  ai?: AiProvider
  logger: Logger
  now(): number
}
