import type { Middleware } from './index.js'

/** Rejects owner-only commands from non-owner senders. */
export const permissionMiddleware: Middleware = async (ctx, next) => {
  if (ctx.command.permission === 'owner' && !ctx.isOwner) {
    await ctx.reply('This command is restricted to the bot owner.')
    return
  }
  await next()
}
