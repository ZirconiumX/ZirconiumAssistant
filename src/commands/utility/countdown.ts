import { formatDuration } from '../../core/text.js'
import type { Command } from '../types.js'

const USAGE = '/countdown <YYYY-MM-DD[ HH:mm]>'
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/

/** Parses a local `YYYY-MM-DD` or `YYYY-MM-DD HH:mm` date, rejecting rolled-over values. */
function parseTarget(input: string): Date | null {
  const match = DATE_PATTERN.exec(input)
  if (!match) return null

  const [, yearToken, monthToken, dayToken, hourToken, minuteToken] = match
  const year = Number(yearToken)
  const month = Number(monthToken)
  const day = Number(dayToken)
  const hour = hourToken ? Number(hourToken) : 0
  const minute = minuteToken ? Number(minuteToken) : 0
  if (hour > 23 || minute > 59) return null

  const target = new Date(year, month - 1, day, hour, minute, 0, 0)
  const valid =
    target.getFullYear() === year &&
    target.getMonth() === month - 1 &&
    target.getDate() === day &&
    target.getHours() === hour &&
    target.getMinutes() === minute
  return valid ? target : null
}

function formatTarget(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock}`
}

export const countdownCommand: Command = {
  name: 'countdown',
  category: 'utility',
  description: 'Count down to a date and time.',
  usage: USAGE,
  async run(ctx) {
    const input = ctx.args.join(' ').trim()
    if (!input) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    const target = parseTarget(input)
    if (!target) {
      await ctx.reply(`Invalid date "${input}". Use ${USAGE}.`)
      return
    }

    const remaining = target.getTime() - ctx.now()
    if (remaining <= 0) {
      await ctx.reply(`⏳ ${formatTarget(target)} has already passed.`)
      return
    }

    await ctx.reply(`⏳ ${formatDuration(remaining)} left until ${formatTarget(target)}.`)
  },
}
