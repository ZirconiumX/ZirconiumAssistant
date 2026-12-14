import { randomUUID } from 'node:crypto'
import type { Config } from '../config.js'
import { RateLimitError } from '../core/errors.js'
import type { Logger } from '../core/logger.js'
import { startOfDay } from '../core/time.js'
import type { ChatRecord } from '../db/records.js'
import type { Repositories } from '../db/repositories/index.js'
import type { InternalMessage, GroupInfo } from '../whatsapp/types.js'
import { selectWindow } from './memory.js'
import type { PendingActionStore } from './pending-actions.js'
import { DEFAULT_PERSONA_PROMPT } from './personas.js'
import type { AiProvider, ChatMessage } from './provider.js'
import { estimateTokens } from './tokens.js'
import type { AgentTool, AgentToolContext } from './tools/types.js'

export interface AgentDeps {
  provider: AiProvider
  repos: Repositories
  config: Config
  logger: Logger
  now: () => number
  tools: AgentTool[]
  pendingActions: PendingActionStore
}

export interface AgentRequest {
  chat: ChatRecord
  message: InternalMessage
  senderJid: string
  isOwner: boolean
  prompt: string
  invokeCommand: (name: string, args: string[]) => Promise<string>
  getGroupInfo?: (jid: string) => Promise<GroupInfo | undefined>
}

const MAX_HISTORY_MESSAGES = 100
const MAX_REPLY_TOKENS = 800
const SUMMARY_MAX_TOKENS = 400

const AGENT_INSTRUCTIONS = [
  'You are an autonomous assistant with tools.',
  'Use tools only when they help, and prefer the fewest steps.',
  'Never invent tool results.',
  'When you have enough information, answer the user directly in plain text.',
  'If a tool needs confirmation, tell the user what must be confirmed.',
].join(' ')

function resolvePersona(deps: AgentDeps, chat: ChatRecord): string {
  if (chat.personaId) {
    const persona = deps.repos.personas.findById(chat.personaId)
    if (persona) return persona.systemPrompt
  }
  const fallback = deps.repos.personas.findByName(deps.config.defaultPersona)
  return fallback?.systemPrompt ?? DEFAULT_PERSONA_PROMPT
}

function parseArguments(raw: string): Record<string, unknown> | null {
  if (!raw.trim()) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

/**
 * Compresses old messages into a rolling summary once the history exceeds the
 * configured threshold, keeping the recent window intact.
 */
async function maybeSummarize(
  deps: AgentDeps,
  chat: ChatRecord,
  model: string,
  senderJid: string,
): Promise<void> {
  const history = deps.repos.messages.list(chat.jid)
  const totalTokens = history.reduce((sum, message) => sum + estimateTokens(message.content), 0)
  if (totalTokens <= deps.config.summaryTriggerTokens) return

  const keep = new Set(selectWindow(history, deps.config.memoryWindowTokens).map((message) => message.id))
  const older = history.filter((message) => !keep.has(message.id))
  if (older.length === 0) return

  const previous = deps.repos.summaries.find(chat.jid)?.summary
  const transcript = older
    .map((message) => `${message.role === 'user' ? 'User' : 'Assistant'}: ${message.content}`)
    .join('\n')

  const prompt = [
    previous ? `Previous summary:\n${previous}` : null,
    'Conversation to compress:',
    transcript,
    'Write a concise summary preserving important facts, decisions and user preferences.',
  ]
    .filter((part): part is string => part !== null)
    .join('\n\n')

  const result = await deps.provider.complete({
    messages: [
      {
        role: 'system',
        content: 'You summarize conversations for an assistant memory. Be concise and factual.',
      },
      { role: 'user', content: prompt },
    ],
    model,
    maxTokens: SUMMARY_MAX_TOKENS,
  })

  const now = deps.now()
  deps.repos.summaries.upsert(chat.jid, result.text, older.at(-1)?.id ?? null, now)
  deps.repos.messages.deleteMany(chat.jid, older.map((message) => message.id))
  deps.repos.usage.record(chat.jid, senderJid, model, result.promptTokens, result.completionTokens, now)
}

/**
 * Runs the agent loop: the model may call tools for up to `AGENT_MAX_STEPS`
 * iterations before it must answer. Side-effecting tools can request user
 * confirmation, which is stored and executed later by /confirm.
 */
export async function runAgent(deps: AgentDeps, request: AgentRequest): Promise<string> {
  const { repos, config } = deps
  const now = deps.now()
  const usedToday = repos.usage.tokensSince(request.senderJid, startOfDay(now))
  if (usedToday >= config.dailyTokenLimit) {
    throw new RateLimitError('Daily AI limit reached. Please try again tomorrow.')
  }

  const persona = resolvePersona(deps, request.chat)
  const summary = repos.summaries.find(request.chat.jid)?.summary
  const history = repos.messages.recent(request.chat.jid, MAX_HISTORY_MESSAGES)
  const window = selectWindow(history, config.memoryWindowTokens)

  const messages: ChatMessage[] = [{ role: 'system', content: `${persona}\n\n${AGENT_INSTRUCTIONS}` }]
  if (summary) messages.push({ role: 'system', content: `Summary of earlier conversation:\n${summary}` })
  const facts = repos.facts.list(request.chat.jid, 10)
  if (facts.length > 0) {
    messages.push({
      role: 'system',
      content: `Known facts about this chat:\n${facts.map((fact) => `- ${fact.content}`).join('\n')}`,
    })
  }
  for (const entry of window) messages.push({ role: entry.role, content: entry.content })
  messages.push({ role: 'user', content: request.prompt })

  const toolDefinitions = deps.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }))

  const model = request.chat.model ?? config.openAiModel
  const toolContext: AgentToolContext = {
    chat: request.chat,
    senderJid: request.senderJid,
    isOwner: request.isOwner,
    message: request.message,
    invokeCommand: request.invokeCommand,
  }
  if (request.getGroupInfo) toolContext.getGroupInfo = request.getGroupInfo

  let finalText: string | undefined

  for (let step = 1; step <= config.agentMaxSteps; step++) {
    const tokensUsed = repos.usage.tokensSince(request.senderJid, startOfDay(deps.now()))
    if (tokensUsed >= config.dailyTokenLimit) {
      finalText = 'Daily AI limit reached. Please try again tomorrow.'
      break
    }

    const result = await deps.provider.complete({
      messages,
      model,
      maxTokens: MAX_REPLY_TOKENS,
      ...(toolDefinitions.length > 0 ? { tools: toolDefinitions } : {}),
    })
    repos.usage.record(
      request.chat.jid,
      request.senderJid,
      model,
      result.promptTokens,
      result.completionTokens,
      deps.now(),
    )

    if (result.toolCalls.length === 0) {
      finalText = result.text.trim() || 'I could not produce an answer.'
      break
    }

    messages.push({ role: 'assistant', content: result.text, toolCalls: result.toolCalls })

    let confirmation: string | undefined
    for (const call of result.toolCalls) {
      const tool = deps.tools.find((candidate) => candidate.name === call.name)
      if (!tool) {
        messages.push({ role: 'tool', toolCallId: call.id, content: `Error: unknown tool "${call.name}".` })
        continue
      }

      const args = parseArguments(call.arguments)
      if (args === null) {
        messages.push({
          role: 'tool',
          toolCallId: call.id,
          content: 'Error: arguments must be a JSON object.',
        })
        continue
      }

      const outcome = await tool.run(args, toolContext)
      if (outcome.status === 'confirm') {
        deps.pendingActions.set(
          request.chat.jid,
          request.senderJid,
          { description: outcome.description, execute: outcome.execute },
          deps.now(),
        )
        confirmation = `Aksi *${outcome.description}* butuh konfirmasi. Balas /confirm untuk menjalankan atau /cancel untuk membatalkan.`
        break
      }
      messages.push({ role: 'tool', toolCallId: call.id, content: outcome.result })
    }

    if (confirmation) {
      finalText = confirmation
      break
    }

    if (step === config.agentMaxSteps) {
      finalText = 'I reached the step limit before finishing. Please refine your request or try again.'
    }
  }

  const answer = finalText ?? 'I could not produce an answer.'

  repos.messages.add(randomUUID(), request.chat.jid, 'user', request.prompt, estimateTokens(request.prompt), deps.now())
  repos.messages.add(
    randomUUID(),
    request.chat.jid,
    'assistant',
    answer,
    estimateTokens(answer),
    deps.now(),
  )

  try {
    await maybeSummarize(deps, request.chat, model, request.senderJid)
  } catch (error) {
    deps.logger.warn({ err: error, chatJid: request.chat.jid }, 'failed to summarize conversation memory')
  }

  return answer
}
