export interface Clock {
  now(): number
}

export const systemClock: Clock = {
  now: () => Date.now(),
}

export interface ControllableClock extends Clock {
  advance(ms: number): void
  set(ms: number): void
}

/** Deterministic clock for tests. */
export function createFixedClock(start = 0): ControllableClock {
  let current = start
  return {
    now: () => current,
    advance: (ms) => {
      current += ms
    },
    set: (ms) => {
      current = ms
    },
  }
}
