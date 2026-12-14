import type { Command } from '../types.js'

export const JOKES: string[] = [
  "Why don't scientists trust atoms? Because they make up everything.",
  "I told my computer I needed a break, and it said: 'No problem, I'll go to sleep.'",
  'Why did the scarecrow win an award? Because he was outstanding in his field.',
  'What do you call a fake noodle? An impasta.',
  "Why don't skeletons fight each other? They don't have the guts.",
  "I'm reading a book about anti-gravity. It's impossible to put down.",
  'Why did the developer go broke? Because he used up all his cache.',
  "What's a programmer's favorite hangout place? The Foo Bar.",
  'Why was the math book sad? It had too many problems.',
  "Parallel lines have so much in common. It's a shame they'll never meet.",
]

function pickJoke(): string {
  const index = Math.floor(Math.random() * JOKES.length)
  return JOKES[index] ?? JOKES[0]!
}

export const jokeCommand: Command = {
  name: 'joke',
  aliases: ['jokes'],
  category: 'utility',
  description: 'Tell a random joke.',
  cooldown: 2,
  async run(ctx) {
    await ctx.reply(`😂 ${pickJoke()}`)
  },
}
