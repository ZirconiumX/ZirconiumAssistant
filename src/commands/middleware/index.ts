import type { CommandContext } from '../types.js'

export type Middleware = (ctx: CommandContext, next: () => Promise<void>) => Promise<void>

/** Composes middleware into a single `(ctx) => Promise<void>` function. */
export function compose(middlewares: Middleware[]): (ctx: CommandContext) => Promise<void> {
  return async (ctx) => {
    let lastIndex = -1
    const dispatch = async (index: number): Promise<void> => {
      if (index <= lastIndex) throw new Error('next() called multiple times')
      lastIndex = index
      const middleware = middlewares[index]
      if (!middleware) return
      await middleware(ctx, () => dispatch(index + 1))
    }
    await dispatch(0)
  }
}
