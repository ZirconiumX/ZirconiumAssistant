import { runAgent, type AgentDeps } from './ai/agent.js'
import { isAutoReplyEligible, stripMentionTokens } from './ai/auto-reply.js'
import { matchesPendingAction, parsePendingActionReply, pendingActionButtons } from './ai/interactive-actions.js'
import { OpenAiCompatibleProvider } from './ai/openai-compatible.js'
import { PendingActionStore, type PendingAction } from './ai/pending-actions.js'
import { DEFAULT_PERSONA_PROMPT } from './ai/personas.js'
import { createAgentTools } from './ai/tools/index.js'
import { compose, type Middleware } from './commands/middleware/index.js'
import { createCooldownMiddleware } from './commands/middleware/cooldown.js'
import { permissionMiddleware } from './commands/middleware/permission.js'
import { createRateLimitMiddleware } from './commands/middleware/rate-limit.js'
import { scopeMiddleware } from './commands/middleware/scope.js'
import { createTimeoutMiddleware } from './commands/middleware/timeout.js'
import { commands } from './commands/index.js'
import { createRegistry } from './commands/registry.js'
import type { BotInfo, CommandContext } from './commands/types.js'
import { loadConfig, type Config } from './config.js'
import { systemClock, type Clock } from './core/clock.js'
import { AppError, CommandError } from './core/errors.js'
import { stripDeviceSuffix } from './core/jid.js'
import { createLogger, type Logger } from './core/logger.js'
import { openDatabase } from './db/index.js'
import { createRepositories, type Repositories } from './db/repositories/index.js'
import { buildCommandContext } from './pipeline/context.js'
import { MessageDeduplicator } from './pipeline/dedupe.js'
import { ChatQueue } from './pipeline/queue.js'
import { MessageRouter } from './pipeline/router.js'
import { ReminderScheduler } from './services/reminder-scheduler.js'
import { ScheduledMessageScheduler } from './services/scheduled-message-scheduler.js'
import { VERSION } from './version.js'
import { BaileysGateway } from './whatsapp/gateway.js'
import type { InternalMessage } from './whatsapp/types.js'

export interface AppOptions {
  env?: NodeJS.ProcessEnv
  clock?: Clock
  logger?: Logger
  /** Called when WhatsApp requires manual intervention (e.g. logged out). */
  onFatal?: (error: Error) => void
}

export interface App {
  start(): Promise<void>
  stop(): Promise<void>
}

export async function createApp(options: AppOptions = {}): Promise<App> {
  const config: Config = loadConfig(options.env ?? process.env)
  const logger = options.logger ?? createLogger(config.logLevel)
  const clock = options.clock ?? systemClock

  const db = openDatabase(config.databasePath, logger)
  const repos: Repositories = createRepositories(db)
  const registry = createRegistry(commands)
  const queue = new ChatQueue()
  const dedupe = new MessageDeduplicator()

  repos.personas.ensure(config.defaultPersona, DEFAULT_PERSONA_PROMPT, clock.now())

  const provider = config.openAiApiKey
    ? new OpenAiCompatibleProvider({
        baseUrl: config.openAiBaseUrl,
        apiKey: config.openAiApiKey,
        defaultModel: config.openAiModel,
      })
    : undefined

  const pendingActions = new PendingActionStore()
  const agentTools = createAgentTools({ repos, config, clock, logger, registry })

  const requestRestart = (): void => {
    logger.info('restart requested')
    setTimeout(() => process.exit(0), 500)
  }

  const bot: BotInfo = {
    name: 'ZirconiumAssistant',
    version: VERSION,
    startedAt: clock.now(),
    prefix: config.commandPrefix,
  }

  const reminders = new ReminderScheduler({
    repos,
    clock,
    logger,
    send: (jid, text) => gateway.sendText(jid, text),
  })

  const scheduledMessages = new ScheduledMessageScheduler({
    repos,
    clock,
    logger,
    send: (jid, text) => gateway.sendText(jid, text),
  })

  const gateway = new BaileysGateway({
    authDir: config.whatsappAuthDir,
    authMethod: config.whatsappAuthMethod,
    phoneNumber: config.whatsappPhoneNumber,
    logger,
    clock,
    onReady: () => {
      reminders.start()
      scheduledMessages.start()
    },
    onFatal: options.onFatal,
  })

  const terminal: Middleware = async (ctx: CommandContext) => {
    await ctx.command.run(ctx)
  }

  const middleware = compose([
    scopeMiddleware,
    permissionMiddleware,
    createCooldownMiddleware(clock),
    createRateLimitMiddleware(clock, config.rateLimitPerMinute),
    createTimeoutMiddleware(config.commandTimeoutMs),
    terminal,
  ])

  /**
   * Runs a bot command on behalf of a message sender and captures its replies.
   * Used by the agent's run_command tool and by confirmed pending actions; it
   * goes through the same middleware chain as ordinary commands.
   */
  const invokeCommand = async (
    message: InternalMessage,
    name: string,
    args: string[],
  ): Promise<string> => {
    const command = registry.resolve(name)
    if (!command) return `Unknown command: /${name}`

    const output: string[] = []
    const ctx = await buildCommandContext(
      message,
      command,
      { name: command.name, args, flags: {} },
      {
        bot,
        config,
        registry,
        repos,
        logger,
        clock,
        reply: async (text) => {
          output.push(text)
        },
        replyInteractive: async (interactive) => {
          const id = await gateway.sendInteractive(message.chatJid, interactive)
          output.push(interactive.body)
          return id
        },
        sendTo: async (jid, text) => {
          await gateway.sendText(jid, text)
        },
        reload: () => gateway.reconnect(),
        pendingActions,
        whatsapp: gateway,
        restart: requestRestart,
        isOwnerJid: (jid) => config.ownerJids.has(stripDeviceSuffix(jid)),
        ...(provider ? { ai: provider } : {}),
      },
    )

    await middleware(ctx)
    return output.join('\n') || 'Command executed.'
  }

  const agentDeps = (): AgentDeps | undefined =>
    provider
      ? {
          provider,
          repos,
          config,
          logger,
          now: () => clock.now(),
          tools: agentTools,
          pendingActions,
        }
      : undefined

  const runAgentForMessage = async (message: InternalMessage, prompt: string): Promise<string> => {
    const deps = agentDeps()
    if (!deps) throw new CommandError('AI is not configured. Set OPENAI_API_KEY in the environment.')

    const now = clock.now()
    const chat =
      repos.chats.find(message.chatJid) ??
      repos.chats.getOrCreate(message.chatJid, message.isGroup ? 'group' : 'dm', now, {
        aiMode: config.aiModeDefault,
      })

    return runAgent(deps, {
      chat,
      message,
      senderJid: message.senderJid,
      isOwner:
        message.fromMe ||
        config.ownerJids.has(stripDeviceSuffix(message.senderJid)) ||
        (message.senderAltJid !== undefined && config.ownerJids.has(stripDeviceSuffix(message.senderAltJid))),
      prompt,
      invokeCommand: (name, args) => invokeCommand(message, name, args),
      getGroupInfo: (jid) => gateway.getGroupInfo(jid),
    })
  }

  /** Handles a reply to an interactive message (button, list row or flow). */
  const handleInteractiveReply = async (message: InternalMessage): Promise<void> => {
    const reply = message.interactive
    if (!reply) return

    const selection = parsePendingActionReply(reply.id)
    if (selection) {
      const now = clock.now()
      const senderIds =
        message.senderAltJid && message.senderAltJid !== message.senderJid
          ? [message.senderJid, message.senderAltJid]
          : [message.senderJid]

      let action: PendingAction | undefined
      let actionSender: string | undefined
      for (const sender of senderIds) {
        const candidate = pendingActions.peek(message.chatJid, sender, now)
        if (candidate) {
          action = candidate
          actionSender = sender
          break
        }
      }

      if (
        !action ||
        !actionSender ||
        action.id !== selection.token ||
        !matchesPendingAction(action, reply.quotedId)
      ) {
        await gateway.sendText(message.chatJid, 'This action is no longer available (it may have expired).')
        return
      }

      pendingActions.take(message.chatJid, actionSender, now)
      if (selection.verb === 'cancel') {
        await gateway.sendText(message.chatJid, `Cancelled: ${action.description}`)
        return
      }

      try {
        const result = await action.execute()
        await gateway.sendText(message.chatJid, `✅ ${action.description}\n${result}`.trim())
      } catch (error) {
        if (error instanceof AppError && error.userMessage) {
          await gateway.sendText(message.chatJid, error.userMessage)
        } else {
          logger.error({ err: error, chatJid: message.chatJid }, 'pending action failed')
          await gateway.sendText(message.chatJid, 'The pending action failed.')
        }
      }
      return
    }

    if (reply.id?.startsWith('help:')) {
      const category = reply.id.slice('help:'.length)
      try {
        const output = await invokeCommand(message, 'help', [category])
        await gateway.sendText(message.chatJid, output)
      } catch (error) {
        if (error instanceof AppError && error.userMessage) {
          await gateway.sendText(message.chatJid, error.userMessage)
        } else {
          logger.error({ err: error, chatJid: message.chatJid }, 'help button failed')
        }
      }
      return
    }

    await gateway.sendText(message.chatJid, 'This button is no longer available.')
  }

  const router = new MessageRouter({
    config,
    registry,
    repos,
    queue,
    logger,
    clock,
    bot,
    reply: (message, text) => gateway.sendText(message.chatJid, text),
    replyInteractive: (message, interactive) => gateway.sendInteractive(message.chatJid, interactive),
    sendTo: (jid, text) => gateway.sendText(jid, text),
    reload: () => gateway.reconnect(),
    pendingActions,
    whatsapp: gateway,
    restart: requestRestart,
    runAgent: runAgentForMessage,
    isCommandEnabled: (name) => repos.commandState.isEnabled(name),
    isOwnerJid: (jid) => config.ownerJids.has(stripDeviceSuffix(jid)),
    middleware,
    ai: provider,
    onInteractive: (message) => handleInteractiveReply(message),
    onPlainMessage: async (message) => {
      if (!isAutoReplyEligible(message, gateway.getBotJids(), [bot.name, config.defaultPersona])) return

      const text = stripMentionTokens(message.text ?? '', message.mentions)
      if (!text) return

      if (!provider) {
        await gateway.sendText(message.chatJid, 'AI is not configured. Set OPENAI_API_KEY in the environment.')
        return
      }

      await gateway.sendTyping(message.chatJid).catch(() => {})
      try {
        const answer = await runAgentForMessage(message, text)
        const pending = pendingActions.peek(message.chatJid, message.senderJid, clock.now())
        if (pending) {
          const id = await gateway.sendInteractive(message.chatJid, {
            body: answer,
            footer: 'Reply /confirm or /cancel if the buttons do not work.',
            buttons: pendingActionButtons(pending),
          })
          pendingActions.attachMessageId(message.chatJid, message.senderJid, pending.id, id)
        } else {
          await gateway.sendText(message.chatJid, answer)
        }
      } catch (error) {
        if (error instanceof AppError && error.userMessage) {
          await gateway.sendText(message.chatJid, error.userMessage)
          return
        }
        logger.error({ err: error, chatJid: message.chatJid }, 'AI auto-reply failed')
        await gateway.sendText(message.chatJid, 'Sorry, the AI request failed. Please try again later.')
      }
    },
  })

  gateway.onMessage((message) => {
    if (dedupe.isDuplicate(message.id)) return
    if (!message.fromMe && message.text) {
      try {
        repos.xp.add(message.chatJid, message.senderJid, 1, clock.now())
      } catch (error) {
        logger.warn({ err: error, chatJid: message.chatJid }, 'failed to record xp')
      }
    }
    void router.handle(message).catch((error: unknown) => {
      logger.error({ err: error, chatJid: message.chatJid }, 'failed to handle message')
    })
  })

  return {
    async start() {
      logger.info({ version: VERSION, prefix: config.commandPrefix }, 'starting ZirconiumAssistant')
      if (config.ownerJids.size === 0) {
        logger.warn('OWNER_JIDS is empty; owner commands will be unavailable')
      }
      if (!provider) logger.warn('OPENAI_API_KEY is not set; AI commands are disabled')
      await gateway.connect()
    },
    async stop() {
      logger.info('shutting down')
      reminders.stop()
      scheduledMessages.stop()
      await gateway.disconnect()
      db.close()
    },
  }
}
