import type { AiProvider } from '../ai/provider.js'
import type { PendingActionStore } from '../ai/pending-actions.js'
import type { CommandRegistry } from '../commands/registry.js'
import type { BotInfo, CommandContext } from '../commands/types.js'
import type { Config } from '../config.js'
import type { Clock } from '../core/clock.js'
import { AppError } from '../core/errors.js'
import type { Logger } from '../core/logger.js'
import type { Repositories } from '../db/repositories/index.js'
import type { InternalMessage, InteractiveMessage, WhatsAppActions } from '../whatsapp/types.js'
import { buildCommandContext, type ContextDependencies } from './context.js'
import { parseCommand } from './parser.js'
import type { ChatQueue } from './queue.js'

export interface MessageRouterOptions {
  config: Config
  registry: CommandRegistry
  repos: Repositories
  queue: ChatQueue
  logger: Logger
  clock: Clock
  bot: BotInfo
  reply: (message: InternalMessage, text: string) => Promise<void>
  replyInteractive?: (message: InternalMessage, interactive: InteractiveMessage) => Promise<string | undefined>
  sendTo: (jid: string, text: string) => Promise<void>
  reload?: () => Promise<void>
  pendingActions: PendingActionStore
  whatsapp: WhatsAppActions
  restart?: () => void
  runAgent?: (message: InternalMessage, prompt: string) => Promise<string>
  isCommandEnabled?: (name: string) => boolean
  isOwnerJid: (jid: string) => boolean
  /** Composed middleware chain that eventually runs the command. */
  middleware: (ctx: CommandContext) => Promise<void>
  ai?: AiProvider
  /** Invoked for non-command messages in chats where AI mode is enabled. */
  onPlainMessage?: (message: InternalMessage) => Promise<void>
  /** Invoked for replies to interactive messages (buttons, list rows, flows). */
  onInteractive?: (message: InternalMessage) => Promise<void>
}

/**
 * Turns an inbound message into either a command invocation or (when AI mode
 * is enabled) an AI reply. Commands for the same chat are serialized.
 */
export class MessageRouter {
  constructor(private readonly options: MessageRouterOptions) {}

  async handle(message: InternalMessage): Promise<void> {
    const { config } = this.options

    // Interactive replies are handled separately: their visible text must
    // never be parsed as a command.
    if (message.interactive) {
      const onInteractive = this.options.onInteractive
      if (!onInteractive) return
      await this.options.queue.run(message.chatJid, () => onInteractive(message))
      return
    }

    if (message.text === null) return

    if (message.text.length > config.maxInputChars) {
      if (message.text.startsWith(config.commandPrefix)) {
        await this.options.reply(
          message,
          `Message is too long (maximum ${config.maxInputChars} characters).`,
        )
      }
      return
    }

    const parsed = parseCommand(message.text, config.commandPrefix)
    if (!parsed) {
      await this.handlePlainMessage(message)
      return
    }

    const command = this.options.registry.resolve(parsed.name)
    if (!command) return
    if (this.options.isCommandEnabled && !this.options.isCommandEnabled(command.name)) {
      await this.options.reply(message, `The /${command.name} command is currently disabled.`)
      return
    }

    await this.options.queue.run(message.chatJid, async () => {
      const ctx = await buildCommandContext(message, command, parsed, this.contextDependencies(message))
      try {
        await this.options.middleware(ctx)
      } catch (error) {
        await this.handleCommandError(ctx, error)
      }
    })
  }

  private async handlePlainMessage(message: InternalMessage): Promise<void> {
    const onPlainMessage = this.options.onPlainMessage
    if (!onPlainMessage) return

    const now = this.options.clock.now()
    const chat = this.options.repos.chats.getOrCreate(
      message.chatJid,
      message.isGroup ? 'group' : 'dm',
      now,
      { aiMode: this.options.config.aiModeDefault },
    )
    if (!chat.aiMode) return

    await this.options.queue.run(message.chatJid, () => onPlainMessage(message))
  }

  private contextDependencies(message: InternalMessage): ContextDependencies {
    const deps: ContextDependencies = {
      bot: this.options.bot,
      config: this.options.config,
      registry: this.options.registry,
      repos: this.options.repos,
      logger: this.options.logger,
      clock: this.options.clock,
      reply: (text) => this.options.reply(message, text),
      ...(this.options.replyInteractive
        ? {
            replyInteractive: (interactive: InteractiveMessage) =>
              this.options.replyInteractive!(message, interactive),
          }
        : {}),
      sendTo: this.options.sendTo,
      pendingActions: this.options.pendingActions,
      whatsapp: this.options.whatsapp,
      isOwnerJid: this.options.isOwnerJid,
    }
    if (this.options.ai) deps.ai = this.options.ai
    if (this.options.reload) deps.reload = this.options.reload
    if (this.options.restart) deps.restart = this.options.restart
    if (this.options.runAgent) deps.runAgent = this.options.runAgent
    return deps
  }

  private async handleCommandError(ctx: CommandContext, error: unknown): Promise<void> {
    if (error instanceof AppError && error.userMessage) {
      await ctx.reply(error.userMessage)
      return
    }
    this.options.logger.error(
      { err: error, command: ctx.command.name, chatJid: ctx.message.chatJid },
      'command failed',
    )
    await ctx.reply('Something went wrong while running that command.')
  }
}
