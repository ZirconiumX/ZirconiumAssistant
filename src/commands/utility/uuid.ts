import { randomUUID } from 'node:crypto'
import type { Command } from '../types.js'

export const uuidCommand: Command = {
  name: 'uuid',
  category: 'utility',
  description: 'Generate a random UUID (v4).',
  async run(ctx) {
    await ctx.reply(`\`${randomUUID()}\``)
  },
}
