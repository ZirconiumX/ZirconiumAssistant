import { randomUUID } from 'node:crypto'
import type { ChatRecord } from '../db/records.js'
import type { Repositories } from '../db/repositories/index.js'
import type { Config } from '../config.js'
import type { Logger } from '../core/logger.js'
import { RateLimitError } from '../core/errors.js'
import { startOfDay } from '../core/time.js'
import { selectWindow } from './memory.js'
import { DEFAULT_PERSONA_PROMPT } from './personas.js'
import type { AiProvider, ChatMessage } from './provider.js'
import { estimateTokens } from './tokens.js'

export interface AssistantDeps {
  provider: AiProvider
  repos: Repositories
  config: Config
  logger: Logger
  now: () => number
}

const MAX_HISTORY_MESSAGES = 100
const MAX_REPLY_TOKENS = 800
const SUMMARY_MAX_TOKENS = 400

function resolvePersona(deps: AssistantDeps, chat: ChatRecord): string {
  if (chat.personaId) {
    const persona = deps.repos.personas.findById(chat.personaId)
    if (persona) return persona.systemPrompt
  }
  const fallback = deps.repos.personas.findByName(deps.config.defaultPersona)
  return fallback?.systemPrompt ?? DEFAULT_PERSONA_PROMPT
}

/**
 * Compresses old messages into a rolling summary once the history exceeds the
 * configured threshold, keeping the recent window intact.
 */
async function maybeSummarize(
  deps: AssistantDeps,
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
 * Generates an AI reply for one chat, persisting both sides of the exchange in
 * the conversation memory and enforcing the daily token budget.
 */
export async function generateReply(
  deps: AssistantDeps,
  chat: ChatRecord,
  senderJid: string,
  prompt: string,
): Promise<string> {
  const now = deps.now()
  const usedToday = deps.repos.usage.tokensSince(senderJid, startOfDay(now))
  if (usedToday >= deps.config.dailyTokenLimit) {
    throw new RateLimitError('Daily AI limit reached. Please try again tomorrow.')
  }

  const persona = resolvePersona(deps, chat)
  const summary = deps.repos.summaries.find(chat.jid)?.summary
  const history = deps.repos.messages.recent(chat.jid, MAX_HISTORY_MESSAGES)
  const window = selectWindow(history, deps.config.memoryWindowTokens)

  const messages: ChatMessage[] = [{ role: 'system', content: persona }]
  if (summary) messages.push({ role: 'system', content: `Summary of earlier conversation:\n${summary}` })
  for (const message of window) messages.push({ role: message.role, content: message.content })
  messages.push({ role: 'user', content: prompt })

  const model = chat.model ?? deps.config.openAiModel
  const result = await deps.provider.complete({ messages, model, maxTokens: MAX_REPLY_TOKENS })

  deps.repos.usage.record(chat.jid, senderJid, model, result.promptTokens, result.completionTokens, now)
  deps.repos.messages.add(randomUUID(), chat.jid, 'user', prompt, estimateTokens(prompt), now)
  deps.repos.messages.add(
    randomUUID(),
    chat.jid,
    'assistant',
    result.text,
    estimateTokens(result.text),
    deps.now(),
  )

  try {
    await maybeSummarize(deps, chat, model, senderJid)
  } catch (error) {
    deps.logger.warn({ err: error, chatJid: chat.jid }, 'failed to summarize conversation memory')
  }

  return result.text
}
