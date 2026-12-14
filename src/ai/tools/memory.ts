import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'

const MAX_FACT_LENGTH = 500
const MAX_FACTS_LISTED = 10
const MAX_MEMORY_MATCHES = 5

export function searchMemoryTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'search_memory',
    description: 'Search earlier AI conversation messages in the current chat.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text to look for' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (query.length < 2) return fail('query must be at least 2 characters')

      const matches = deps.repos.messages.search(ctx.chat.jid, query, MAX_MEMORY_MATCHES)
      if (matches.length === 0) return ok('No matching messages.')
      return ok(
        matches
          .map(
            (message) =>
              `[${new Date(message.createdAt).toISOString()}] ${message.role}: ${message.content.slice(0, 300)}`,
          )
          .join('\n'),
      )
    },
  }
}

export function rememberFactTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'remember_fact',
    description:
      'Remember a durable fact or preference about this chat so it is available in future conversations.',
    parameters: {
      type: 'object',
      properties: {
        content: { type: 'string', description: 'Fact to remember, e.g. "The user prefers short answers"' },
      },
      required: ['content'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const content = typeof args.content === 'string' ? args.content.trim() : ''
      if (content.length < 3) return fail('content must be at least 3 characters')
      if (content.length > MAX_FACT_LENGTH) return fail(`content must be at most ${MAX_FACT_LENGTH} characters`)
      if (deps.repos.facts.has(ctx.chat.jid, content)) return ok('Already remembered.')

      const fact = deps.repos.facts.add(ctx.chat.jid, content, deps.clock.now())
      return ok(`Remembered (#${fact.id}): ${fact.content}`)
    },
  }
}

export function recallFactsTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'recall_facts',
    description: 'Search remembered facts about this chat, or list the most recent ones.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional text to search for' },
      },
      additionalProperties: false,
    },
    async run(args, ctx) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      const facts = query
        ? deps.repos.facts.search(ctx.chat.jid, query)
        : deps.repos.facts.list(ctx.chat.jid, MAX_FACTS_LISTED)

      if (facts.length === 0) return ok(query ? 'No matching facts.' : 'No facts remembered yet.')
      return ok(facts.map((fact) => `#${fact.id}: ${fact.content}`).join('\n'))
    },
  }
}

export function forgetFactTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'forget_fact',
    description: 'Forget a remembered fact by id. Requires user confirmation.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number', description: 'Fact id from recall_facts' } },
      required: ['id'],
      additionalProperties: false,
    },
    async run(args, ctx) {
      const id = Number(args.id)
      if (!Number.isInteger(id) || id <= 0) return fail('id must be a positive integer')

      const fact = deps.repos.facts.findById(ctx.chat.jid, id)
      if (!fact) return fail(`Fact #${id} not found in this chat.`)

      return {
        status: 'confirm',
        description: `Forget fact #${id}: ${fact.content}`,
        execute: async () => {
          const removed = deps.repos.facts.remove(ctx.chat.jid, id)
          return removed ? `Fact #${id} forgotten.` : `Fact #${id} was already removed.`
        },
      }
    },
  }
}
