import type { Command } from '../types.js'

const USAGE = '/age <YYYY-MM-DD>'
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

/** Parses a local `YYYY-MM-DD` date at midnight, rejecting rolled-over values. */
function parseDate(input: string): Date | null {
  const match = DATE_PATTERN.exec(input)
  if (!match) return null

  const [, yearToken, monthToken, dayToken] = match
  const year = Number(yearToken)
  const month = Number(monthToken)
  const day = Number(dayToken)

  const date = new Date(year, month - 1, day, 0, 0, 0, 0)
  const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return valid ? date : null
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** Adds months, clamping the day-of-month (Jan 31 + 1 month = Feb 28/29). */
function addMonthsClamped(date: Date, months: number): Date {
  const result = new Date(date)
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() + months)
  result.setDate(Math.min(day, daysInMonth(result.getFullYear(), result.getMonth())))
  return result
}

/** Calendar difference between two midnights, expressed as years, months and days. */
function calendarDiff(from: Date, to: Date): { years: number; months: number; days: number } {
  let years = to.getFullYear() - from.getFullYear()
  let anchor = addMonthsClamped(from, years * 12)
  if (anchor.getTime() > to.getTime()) {
    years -= 1
    anchor = addMonthsClamped(from, years * 12)
  }

  let months = 0
  while (months < 12) {
    const next = addMonthsClamped(anchor, 1)
    if (next.getTime() > to.getTime()) break
    anchor = next
    months += 1
  }

  const days = Math.max(0, Math.floor((to.getTime() - anchor.getTime()) / DAY_MS))
  return { years, months, days }
}

export const ageCommand: Command = {
  name: 'age',
  category: 'utility',
  description: 'Calculate your age in years, months and days.',
  usage: USAGE,
  async run(ctx) {
    const input = ctx.args[0]?.trim()
    if (!input) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const birth = parseDate(input)
    if (!birth) {
      await ctx.reply(`Invalid date "${input}". Use ${USAGE}.`)
      return
    }

    const now = new Date(ctx.now())
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (birth.getTime() > today.getTime()) {
      await ctx.reply('That date is in the future. Send a date of birth in the past.')
      return
    }

    const { years, months, days } = calendarDiff(birth, today)
    await ctx.reply(`🎂 You are *${years} years, ${months} months and ${days} days* old.`)
  },
}
