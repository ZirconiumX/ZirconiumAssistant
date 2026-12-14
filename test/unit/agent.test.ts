import { describe, expect, it } from 'vitest'
import { runAgent, type AgentDeps, type AgentRequest } from '../../src/ai/agent.js'
import { PendingActionStore } from '../../src/ai/pending-actions.js'
import type { AgentTool } from '../../src/ai/tools/types.js'
import { loadConfig } from '../../src/config.js'
import { createFixedClock } from '../../src/core/clock.js'
import { RateLimitError } from '../../src/core/errors.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { makeMessage } from '../fixtures/context.js'
import { FakeAiProvider } from '../fixtures/fake-ai.js'

const CHAT_JID = 'chat@s.whatsapp.net'
const SENDER_JID = 'user@s.whatsapp.net'

function setup(env: NodeJS.ProcessEnv = {}, provider = new FakeAiProvider()) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1_000_000)
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr', ...env })
  const chat = repos.chats.getOrCreate(CHAT_JID, 'dm', clock.now())
  const pendingActions = new PendingActionStore()
  const tools: AgentTool[] = []
  const deps: AgentDeps = {
    provider,
    repos,
    config,
    logger: silentLogger(),
    now: () => clock.now(),
    tools,
    pendingActions,
  }
  const message = makeMessage({ chatJid: CHAT_JID, senderJid: SENDER_JID, text: 'Hi' })
  const request: AgentRequest = {
    chat,
    message,
    senderJid: SENDER_JID,
    isOwner: false,
    prompt: 'Hi',
    invokeCommand: async () => 'command output',
  }
  return { db, repos, clock, config, chat, deps, provider, pendingActions, request }
}

describe('runAgent', () => {
  it('returns the answer and stores both sides of the exchange', async () => {
    const { db, repos, chat, deps, request } = setup()

    const answer = await runAgent(deps, request)

    expect(answer).toBe('Hello from AI')
    const history = repos.messages.list(chat.jid)
    expect(history.map((message) => message.role)).toEqual(['user', 'assistant'])
    expect(history[0]?.content).toBe('Hi')
    expect(repos.usage.tokensSince(SENDER_JID, 0)).toBe(15)
    db.close()
  })

  it('includes the persona and rolling summary in the prompt', async () => {
    const { db, repos, chat, deps, provider, request } = setup()
    repos.personas.create('tutor', 'You are a patient tutor.', deps.now())
    const persona = repos.personas.findByName('tutor')
    repos.chats.setPersona(chat.jid, persona?.id ?? null, deps.now())
    repos.summaries.upsert(chat.jid, 'They talked about cats.', null, deps.now())

    const updatedChat = repos.chats.find(chat.jid)
    await runAgent(deps, { ...request, chat: updatedChat ?? chat })

    const messages = provider.calls[0]?.messages ?? []
    expect(messages[0]?.content).toContain('You are a patient tutor.')
    expect(messages.some((message) => message.content.includes('cats'))).toBe(true)
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'Hi' })
    db.close()
  })

  it('injects remembered facts into the prompt', async () => {
    const { db, repos, chat, deps, provider, request } = setup()
    repos.facts.add(chat.jid, 'User prefers short answers', deps.now())

    await runAgent(deps, request)

    const systemMessages = provider.calls[0]?.messages.filter((message) => message.role === 'system') ?? []
    expect(systemMessages.some((message) => message.content.includes('short answers'))).toBe(true)
    db.close()
  })

  it('enforces the daily token budget', async () => {
    const { db, repos, chat, deps, provider, request } = setup({ DAILY_TOKEN_LIMIT: '50' })
    repos.usage.record(chat.jid, SENDER_JID, 'model', 30, 30, deps.now())

    await expect(runAgent(deps, request)).rejects.toBeInstanceOf(RateLimitError)
    expect(provider.calls).toHaveLength(0)
    db.close()
  })

  it('executes tool calls and feeds the results back to the model', async () => {
    const provider = new FakeAiProvider([
      { toolCalls: [{ id: 'call-1', name: 'calculate', arguments: '{"expression":"2+2"}' }] },
      'The answer is 4',
    ])
    const { db, deps, request } = setup({}, provider)
    const invocations: Array<Record<string, unknown>> = []
    deps.tools.push({
      name: 'calculate',
      description: 'Calculate.',
      parameters: { type: 'object' },
      async run(args) {
        invocations.push(args)
        return { status: 'ok', result: '2+2 = 4' }
      },
    })

    const answer = await runAgent(deps, request)

    expect(answer).toBe('The answer is 4')
    expect(invocations).toEqual([{ expression: '2+2' }])
    const followUp = provider.calls[1]?.messages ?? []
    expect(followUp.at(-1)).toEqual({ role: 'tool', toolCallId: 'call-1', content: '2+2 = 4' })
    db.close()
  })

  it('stops after the configured step limit', async () => {
    const provider = new FakeAiProvider(
      Array.from({ length: 5 }, () => ({
        toolCalls: [{ id: 'call', name: 'noop', arguments: '{}' }],
      })),
    )
    const { db, deps, request } = setup({ AGENT_MAX_STEPS: '2' }, provider)
    deps.tools.push({
      name: 'noop',
      description: 'Noop.',
      parameters: { type: 'object' },
      async run() {
        return { status: 'ok', result: 'ok' }
      },
    })

    const answer = await runAgent(deps, request)

    expect(answer).toContain('step limit')
    expect(provider.calls).toHaveLength(2)
    db.close()
  })

  it('stores pending actions for confirmation instead of executing them', async () => {
    const provider = new FakeAiProvider([
      { toolCalls: [{ id: 'call-1', name: 'danger', arguments: '{}' }] },
    ])
    const { db, deps, request, pendingActions } = setup({}, provider)
    let executed = false
    deps.tools.push({
      name: 'danger',
      description: 'Dangerous.',
      parameters: { type: 'object' },
      async run() {
        return {
          status: 'confirm',
          description: '/broadcast hi',
          execute: async () => {
            executed = true
            return 'sent'
          },
        }
      },
    })

    const answer = await runAgent(deps, request)

    expect(answer).toContain('/confirm')
    expect(executed).toBe(false)
    const pending = pendingActions.take(CHAT_JID, SENDER_JID, deps.now())
    expect(pending?.description).toBe('/broadcast hi')
    await pending?.execute()
    expect(executed).toBe(true)
    db.close()
  })

  it('summarizes and compacts old messages when the history exceeds the trigger', async () => {
    // The main reply is requested first, then the summary.
    const provider = new FakeAiProvider(['The reply', 'Summary of old messages'])
    const { db, repos, chat, deps, request } = setup(
      { MEMORY_WINDOW_TOKENS: '20', SUMMARY_TRIGGER_TOKENS: '30' },
      provider,
    )
    for (let i = 0; i < 10; i++) {
      repos.messages.add(
        `m${i}`,
        chat.jid,
        i % 2 === 0 ? 'user' : 'assistant',
        `message number ${i} with some padding text`,
        0,
        1000 + i,
      )
    }

    const answer = await runAgent(deps, request)

    expect(answer).toBe('The reply')
    expect(provider.calls.length).toBeGreaterThanOrEqual(2)
    expect(repos.summaries.find(chat.jid)?.summary).toBe('Summary of old messages')
    expect(repos.messages.list(chat.jid).length).toBeLessThan(12)
    db.close()
  })
})
