import type { Middleware } from './index.js'

/**
 * Rejects commands outside their declared scope. Commands without a scope
 * work in both direct messages and groups.
 */
export const scopeMiddleware: Middleware = async (ctx, next) => {
  const scope = ctx.command.scope
  if (!scope || scope.length === 0) {
    await next()
    return
  }

  const where = ctx.message.isGroup ? 'group' : 'dm'
  if (!scope.includes(where)) {
    const allowed = scope.map((entry) => (entry === 'group' ? 'groups' : 'direct messages')).join(' or ')
    await ctx.reply(`This command can only be used in ${allowed}.`)
    return
  }

  await next()
}
