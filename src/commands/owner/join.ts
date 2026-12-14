import type { Command } from '../types.js'

const USAGE = '/join <https://chat.whatsapp.com/CODE | CODE>'
const INVITE_URL = /chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i
const RAW_CODE = /^[A-Za-z0-9_-]{4,}$/

function extractCode(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const fromUrl = trimmed.match(INVITE_URL)?.[1]
  if (fromUrl) return fromUrl
  return RAW_CODE.test(trimmed) ? trimmed : undefined
}

export const joinCommand: Command = {
  name: 'join',
  category: 'owner',
  permission: 'owner',
  description: 'Join a group from an invite link or code.',
  usage: USAGE,
  async run(ctx) {
    const input = ctx.args[0]
    if (!input) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const code = extractCode(input)
    if (!code) {
      await ctx.reply(`Invalid invite link or code. Usage: ${USAGE}`)
      return
    }

    const jid = await ctx.whatsapp.joinGroup(code)
    if (jid) {
      await ctx.reply(`Joined group: ${jid}`)
    } else {
      await ctx.reply(`Join request sent for code ${code}.`)
    }
  },
}
