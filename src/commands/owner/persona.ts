import type { Command } from '../types.js'

const NAME_PATTERN = /^[a-z0-9_-]{1,32}$/
const USAGE = '/persona list | show [name] | set <name> | create <name> <prompt> | clear'

export const personaCommand: Command = {
  name: 'persona',
  category: 'owner',
  permission: 'owner',
  description: 'Manage AI personas.',
  usage: USAGE,
  risk: 'confirm',
  async run(ctx) {
    const [subcommand, ...rest] = ctx.args
    const action = (subcommand ?? 'list').toLowerCase()
    const now = ctx.now()

    if (action === 'list') {
      const personas = ctx.db.personas.list()
      if (personas.length === 0) {
        await ctx.reply('No personas yet. Create one with /persona create <name> <prompt>.')
        return
      }
      const lines = ['*Personas*']
      for (const persona of personas) {
        const active = persona.id === ctx.chat.personaId ? ' (active in this chat)' : ''
        lines.push(`- ${persona.name} (id ${persona.id})${active}`)
      }
      await ctx.reply(lines.join('\n'))
      return
    }

    if (action === 'show') {
      const name = rest[0]
      const persona = name
        ? ctx.db.personas.findByName(name)
        : ctx.chat.personaId
          ? ctx.db.personas.findById(ctx.chat.personaId)
          : undefined
      if (!persona) {
        await ctx.reply(name ? `Persona "${name}" not found.` : 'No persona is set for this chat.')
        return
      }
      await ctx.reply(`*${persona.name}*\n${persona.systemPrompt}`)
      return
    }

    if (action === 'set') {
      const name = rest[0]
      if (!name) {
        await ctx.reply(`Usage: ${USAGE}`)
        return
      }
      const persona = ctx.db.personas.findByName(name)
      if (!persona) {
        await ctx.reply(`Persona "${name}" not found.`)
        return
      }
      ctx.db.chats.setPersona(ctx.chat.jid, persona.id, now)
      await ctx.reply(`Persona for this chat set to "${persona.name}".`)
      return
    }

    if (action === 'create') {
      const [name, ...promptParts] = rest
      const prompt = promptParts.join(' ').trim()
      if (!name || !prompt) {
        await ctx.reply(`Usage: ${USAGE}`)
        return
      }
      if (!NAME_PATTERN.test(name)) {
        await ctx.reply('Persona names may only contain lowercase letters, digits, "_" and "-" (max 32 characters).')
        return
      }
      if (ctx.db.personas.findByName(name)) {
        await ctx.reply(`Persona "${name}" already exists.`)
        return
      }
      const persona = ctx.db.personas.create(name, prompt, now)
      await ctx.reply(`Persona "${persona.name}" created (id ${persona.id}).`)
      return
    }

    if (action === 'clear') {
      ctx.db.chats.setPersona(ctx.chat.jid, null, now)
      await ctx.reply('Persona cleared for this chat.')
      return
    }

    await ctx.reply(`Usage: ${USAGE}`)
  },
}
