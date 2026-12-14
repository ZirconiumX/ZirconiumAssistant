import { describe, expect, it } from 'vitest'
import { generateReply, type AssistantDeps } from '../../src/ai/assistant.js'
import { loadConfig } from '../../src/config.js'
import { createFixedClock } from '../../src/core/clock.js'
import { RateLimitError } from '../../src/core/errors.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { FakeAiProvider } from '../fixtures/fake-ai.js'

const CHAT_JID = 'chat@s.whatsapp.net'
const SENDER_JID = 'user@s.whatsapp.net'

function setup(env: NodeJS.ProcessEnv = {}, provider = new FakeAiProvider()) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1_000_000)
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr', ...env })
  const chat = repos.chats.getOrCreate(CHAT_JID, 'dm', clock.now())
  const deps: AssistantDeps = {
    provider,
    repos,
    config,
    logger: silentLogger(),
    now: () => clock.now(),
  }
  return { db, repos, clock, config, chat, deps, provider }
}

describe('generateReply', () => {
  it('returns the answer and stores both sides of the exchange', async () => {
    const { db, repos, chat, deps } = setup()

    const answer = await generateReply(deps, chat, SENDER_JID, 'Hi')

    expect(answer).toBe('Hello from AI')
    const history = repos.messages.list(chat.jid)
    expect(history.map((message) => message.role)).toEqual(['user', 'assistant'])
    expect(history[0]?.content).toBe('Hi')
    expect(repos.usage.tokensSince(SENDER_JID, 0)).toBe(15)
    db.close()
  })

  it('includes the persona and the rolling summary in the prompt', async () => {
    const { db, repos, chat, deps, provider } = setup()
    repos.personas.create('tutor', 'You are a patient tutor.', deps.now())
    const persona = repos.personas.findByName('tutor')
    repos.chats.setPersona(chat.jid, persona?.id ?? null, deps.now())
    repos.summaries.upsert(chat.jid, 'They talked about cats.', null, deps.now())

    const updatedChat = repos.chats.find(chat.jid)
    await generateReply(deps, updatedChat ?? chat, SENDER_JID, 'Hello')

    const messages = provider.calls[0]?.messages ?? []
    expect(messages[0]).toEqual({ role: 'system', content: 'You are a patient tutor.' })
    expect(messages.some((message) => message.content.includes('cats'))).toBe(true)
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'Hello' })
    db.close()
  })

  it('enforces the daily token budget', async () => {
    const { db, repos, chat, deps, provider } = setup({ DAILY_TOKEN_LIMIT: '50' })
    repos.usage.record(chat.jid, SENDER_JID, 'model', 30, 30, deps.now())

    await expect(generateReply(deps, chat, SENDER_JID, 'Hi')).rejects.toBeInstanceOf(RateLimitError)
    expect(provider.calls).toHaveLength(0)
    db.close()
  })

  it('summarizes and compacts old messages when the history exceeds the trigger', async () => {
    // The main reply is requested first, then the summary.
    const provider = new FakeAiProvider(['The reply', 'Summary of old messages'])
    const { db, repos, chat, deps } = setup(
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

    const answer = await generateReply(deps, chat, SENDER_JID, 'Hi')

    expect(answer).toBe('The reply')
    expect(provider.calls.length).toBeGreaterThanOrEqual(2)
    expect(repos.summaries.find(chat.jid)?.summary).toBe('Summary of old messages')
    expect(repos.messages.list(chat.jid).length).toBeLessThan(12)
    db.close()
  })
})
