import type { Clock } from '../../core/clock.js'
import { startOfDay } from '../../core/time.js'
import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'

export function currentTimeTool(clock: Clock): AgentTool {
  return {
    name: 'current_time',
    description: 'Get the current date and time in the server timezone.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run() {
      const now = clock.now()
      return ok(`${new Date(now).toString()} (epoch ms: ${now})`)
    },
  }
}

export function chatInfoTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'chat_info',
    description:
      'Show settings and counters for the current chat: AI mode, persona, model, pending reminders and known facts.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run(_args, ctx) {
      const persona = ctx.chat.personaId ? deps.repos.personas.findById(ctx.chat.personaId) : undefined
      return ok(
        [
          `Chat: ${ctx.chat.jid} (${ctx.chat.type})`,
          `AI mode: ${ctx.chat.aiMode ? 'ON' : 'OFF'}`,
          `Persona: ${persona?.name ?? 'default'}`,
          `Model: ${ctx.chat.model ?? deps.config.openAiModel}`,
          `Pending reminders: ${deps.repos.reminders.countPendingForChat(ctx.chat.jid)}`,
          `Known facts: ${deps.repos.facts.count(ctx.chat.jid)}`,
        ].join('\n'),
      )
    },
  }
}

export function usageTodayTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'usage_today',
    description: 'Show how many AI tokens the sender has used today and how much budget remains.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run(_args, ctx) {
      const used = deps.repos.usage.tokensSince(ctx.senderJid, startOfDay(deps.clock.now()))
      const remaining = Math.max(0, deps.config.dailyTokenLimit - used)
      return ok(
        `Tokens used today: ${used}\nRemaining budget: ${remaining} (daily limit ${deps.config.dailyTokenLimit})`,
      )
    },
  }
}

export function groupInfoTool(): AgentTool {
  return {
    name: 'group_info',
    description: 'Get the subject, description and member count of the current group.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run(_args, ctx) {
      if (!ctx.getGroupInfo) return fail('Group information is not available in this environment.')
      const info = await ctx.getGroupInfo(ctx.chat.jid)
      if (!info) return fail('Group information is not available (this chat may not be a group).')
      return ok(
        [
          `Subject: ${info.subject}`,
          `Description: ${info.description ?? '(none)'}`,
          `Participants: ${info.participants.length}`,
          `Announce mode: ${info.announce ? 'ON' : 'OFF'}`,
        ].join('\n'),
      )
    },
  }
}

export function personaInfoTool(deps: AgentToolDeps): AgentTool {
  return {
    name: 'persona_info',
    description: 'List AI personas or show one persona prompt. Restricted to the bot owner.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Optional persona name' },
      },
      additionalProperties: false,
    },
    async run(args, ctx) {
      if (!ctx.isOwner) return fail('Personas are restricted to the bot owner.')

      const name = typeof args.name === 'string' ? args.name.trim() : ''
      if (name) {
        const persona = deps.repos.personas.findByName(name)
        if (!persona) return fail(`Persona "${name}" not found.`)
        return ok(`#${persona.id} ${persona.name}\n${persona.systemPrompt}`)
      }

      const personas = deps.repos.personas.list()
      if (personas.length === 0) return ok('No personas configured.')
      return ok(
        personas
          .map((persona) => `#${persona.id} ${persona.name}${persona.id === ctx.chat.personaId ? ' (active)' : ''}`)
          .join('\n'),
      )
    },
  }
}
