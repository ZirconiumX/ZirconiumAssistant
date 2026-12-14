import type { Command } from '../types.js'

const USAGE = '/currency <amount> <from> <to> (e.g. /currency 100 USD EUR)'
const TIMEOUT_MS = 10_000

interface ExchangeRates {
  result?: string
  rates?: Record<string, number>
  'error-type'?: string
}

function formatAmount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

function formatRate(value: number): string {
  return String(Number(value.toPrecision(6)))
}

export const currencyCommand: Command = {
  name: 'currency',
  aliases: ['fx', 'exchange'],
  category: 'utility',
  description: 'Convert an amount between currencies.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const [amountToken, fromToken, toToken] = ctx.args
    if (!amountToken || !fromToken || !toToken) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const amount = Number(amountToken.replace(/,/g, ''))
    if (!Number.isFinite(amount) || amount <= 0) {
      await ctx.reply(`Invalid amount *${amountToken}*. Use a positive number.`)
      return
    }

    const from = fromToken.toUpperCase()
    const to = toToken.toUpperCase()
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
      await ctx.reply('Currency codes must be three letters, e.g. USD or EUR.')
      return
    }

    try {
      const response = await fetch(
        `https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = (await response.json()) as ExchangeRates
      if (data.result && data.result !== 'success') {
        throw new Error(data['error-type'] ?? 'exchange rate lookup failed')
      }

      const rate = data.rates?.[to]
      if (typeof rate !== 'number') {
        await ctx.reply(`No exchange rate available for *${from}* → *${to}*.`)
        return
      }

      const converted = amount * rate
      await ctx.reply(
        `💱 ${formatAmount(amount)} ${from} = ${formatAmount(converted)} ${to}\nRate: 1 ${from} = ${formatRate(rate)} ${to}`,
      )
    } catch {
      await ctx.reply('Could not convert currency right now. Try again later.')
    }
  },
}
