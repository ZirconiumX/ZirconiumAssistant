import type { Command } from '../types.js'

const USAGE = '/weather <city> (e.g. /weather Jakarta)'
const TIMEOUT_MS = 10_000

interface GeocodingPlace {
  name?: string
  country?: string
  latitude: number
  longitude: number
}

interface GeocodingResult {
  results?: GeocodingPlace[]
}

interface ForecastResult {
  current?: {
    temperature_2m?: number
    wind_speed_10m?: number
  }
}

export const weatherCommand: Command = {
  name: 'weather',
  aliases: ['forecast'],
  category: 'utility',
  description: 'Show the current weather for a city.',
  usage: USAGE,
  cooldown: 3,
  async run(ctx) {
    const city = ctx.args.join(' ').trim()
    if (!city) {
      await ctx.reply(`Usage: ${USAGE}`)
      return
    }

    try {
      const geocodingResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (!geocodingResponse.ok) throw new Error(`HTTP ${geocodingResponse.status}`)

      const geocoding = (await geocodingResponse.json()) as GeocodingResult
      const place = geocoding.results?.[0]
      if (!place) {
        await ctx.reply(`Could not find a place called *${city}*.`)
        return
      }

      const forecastResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      )
      if (!forecastResponse.ok) throw new Error(`HTTP ${forecastResponse.status}`)

      const forecast = (await forecastResponse.json()) as ForecastResult
      const temperature = forecast.current?.temperature_2m
      const wind = forecast.current?.wind_speed_10m
      if (typeof temperature !== 'number' || typeof wind !== 'number') {
        await ctx.reply(`Weather data is unavailable for *${city}* right now.`)
        return
      }

      const location = [place.name ?? city, place.country].filter(Boolean).join(', ')
      await ctx.reply(
        `🌤️ *${location}*\n🌡️ Temperature: ${temperature} °C\n💨 Wind: ${wind} km/h`,
      )
    } catch {
      await ctx.reply(`Could not load weather for *${city}* right now. Try again later.`)
    }
  },
}
