import type { Command } from '../types.js'

const USAGE = '/unit <value> <from> <to> (e.g. /unit 10 km mi)'

const LENGTH_UNITS: Record<string, number> = { m: 1, km: 1000, mi: 1609.344, ft: 0.3048 }
const MASS_UNITS: Record<string, number> = {
  kg: 1,
  g: 0.001,
  lb: 0.45359237,
  oz: 0.028349523125,
}
const TEMPERATURE_UNITS = new Set(['c', 'f', 'k'])

function formatNumber(value: number): string {
  const rounded = Math.round(value * 1e6) / 1e6
  return String(rounded)
}

function toCelsius(value: number, unit: string): number {
  if (unit === 'f') return ((value - 32) * 5) / 9
  if (unit === 'k') return value - 273.15
  return value
}

function fromCelsius(value: number, unit: string): number {
  if (unit === 'f') return (value * 9) / 5 + 32
  if (unit === 'k') return value + 273.15
  return value
}

export const unitCommand: Command = {
  name: 'unit',
  aliases: ['convert'],
  category: 'utility',
  description: 'Convert length, mass or temperature units.',
  usage: USAGE,
  async run(ctx) {
    const [valueToken, fromToken, toToken] = ctx.args
    if (valueToken === undefined || fromToken === undefined || toToken === undefined) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const value = Number(valueToken)
    if (!Number.isFinite(value)) {
      await ctx.reply(`Invalid value "${valueToken}". Use a number.`)
      return
    }

    const from = fromToken.toLowerCase()
    const to = toToken.toLowerCase()

    const fromLength = LENGTH_UNITS[from]
    const toLength = LENGTH_UNITS[to]
    if (fromLength !== undefined && toLength !== undefined) {
      const result = (value * fromLength) / toLength
      await ctx.reply(`${valueToken} ${from} = *${formatNumber(result)}* ${to}`)
      return
    }

    const fromMass = MASS_UNITS[from]
    const toMass = MASS_UNITS[to]
    if (fromMass !== undefined && toMass !== undefined) {
      const result = (value * fromMass) / toMass
      await ctx.reply(`${valueToken} ${from} = *${formatNumber(result)}* ${to}`)
      return
    }

    if (TEMPERATURE_UNITS.has(from) && TEMPERATURE_UNITS.has(to)) {
      const result = fromCelsius(toCelsius(value, from), to)
      await ctx.reply(`${valueToken} ${from} = *${formatNumber(result)}* ${to}`)
      return
    }

    await ctx.reply(
      'Unsupported conversion. Try length (m, km, mi, ft), mass (kg, g, lb, oz) or temperature (c, f, k).',
    )
  },
}
