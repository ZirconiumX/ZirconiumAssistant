import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Command } from '../../src/commands/types.js'
import { currencyCommand } from '../../src/commands/utility/currency.js'
import { defineCommand } from '../../src/commands/utility/define.js'
import { githubCommand } from '../../src/commands/utility/github.js'
import { weatherCommand } from '../../src/commands/utility/weather.js'
import { createContextHarness, type ContextHarness } from '../fixtures/context.js'

const harnesses: ContextHarness[] = []

function setup(command: Command, args: string[]): ContextHarness {
  const harness = createContextHarness({ command, args })
  harnesses.push(harness)
  return harness
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  for (const harness of harnesses.splice(0)) harness.db.close()
})

describe('/define', () => {
  it('formats the first definition and example', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse([
          {
            word: 'zirconium',
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [
                  {
                    definition: 'A chemical element with the symbol Zr.',
                    example: 'Zirconium is highly corrosion resistant.',
                  },
                ],
              },
            ],
          },
        ]),
      ),
    )

    const { ctx, replies } = setup(defineCommand, ['zirconium'])
    await defineCommand.run(ctx)

    expect(replies).toEqual([
      '📖 *zirconium* _(noun)_\nA chemical element with the symbol Zr.\n_Example:_ Zirconium is highly corrosion resistant.',
    ])
  })

  it('replies with a friendly error when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 500)))

    const { ctx, replies } = setup(defineCommand, ['zirconium'])
    await defineCommand.run(ctx)

    expect(replies).toEqual(['Could not look up *zirconium* right now. Try again later.'])
  })

  it('asks for a word when none is given', async () => {
    const { ctx, replies } = setup(defineCommand, [])
    await defineCommand.run(ctx)

    expect(replies).toEqual(['Usage: /define <word>'])
  })
})

describe('/github', () => {
  it('formats repository details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          full_name: 'facebook/react',
          description: 'A JavaScript library for building user interfaces.',
          stargazers_count: 230000,
          language: 'TypeScript',
          html_url: 'https://github.com/facebook/react',
        }),
      ),
    )

    const { ctx, replies } = setup(githubCommand, ['facebook/react'])
    await githubCommand.run(ctx)

    expect(replies).toEqual([
      '🐙 *facebook/react*\nA JavaScript library for building user interfaces.\n⭐ 230000 stars · TypeScript\nhttps://github.com/facebook/react',
    ])
  })

  it('replies with a friendly error when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 500)))

    const { ctx, replies } = setup(githubCommand, ['facebook/react'])
    await githubCommand.run(ctx)

    expect(replies).toEqual([
      'Could not load GitHub repository *facebook/react* right now. Try again later.',
    ])
  })
})

describe('/weather', () => {
  it('geocodes the city and formats the forecast', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input)
        if (url.startsWith('https://geocoding-api.open-meteo.com/')) {
          return jsonResponse({
            results: [
              { name: 'Jakarta', country: 'Indonesia', latitude: -6.2, longitude: 106.8 },
            ],
          })
        }
        if (url.startsWith('https://api.open-meteo.com/')) {
          return jsonResponse({ current: { temperature_2m: 30.5, wind_speed_10m: 12 } })
        }
        throw new Error(`unexpected url: ${url}`)
      }),
    )

    const { ctx, replies } = setup(weatherCommand, ['Jakarta'])
    await weatherCommand.run(ctx)

    expect(replies).toEqual(['🌤️ *Jakarta, Indonesia*\n🌡️ Temperature: 30.5 °C\n💨 Wind: 12 km/h'])
  })

  it('replies with a friendly error when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 503)))

    const { ctx, replies } = setup(weatherCommand, ['Jakarta'])
    await weatherCommand.run(ctx)

    expect(replies).toEqual(['Could not load weather for *Jakarta* right now. Try again later.'])
  })
})

describe('/currency', () => {
  it('converts using the latest rate', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ result: 'success', rates: { EUR: 0.92 } })),
    )

    const { ctx, replies } = setup(currencyCommand, ['100', 'usd', 'eur'])
    await currencyCommand.run(ctx)

    expect(replies).toEqual(['💱 100 USD = 92 EUR\nRate: 1 USD = 0.92 EUR'])
  })

  it('replies with a friendly error when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 500)))

    const { ctx, replies } = setup(currencyCommand, ['100', 'USD', 'EUR'])
    await currencyCommand.run(ctx)

    expect(replies).toEqual(['Could not convert currency right now. Try again later.'])
  })
})
