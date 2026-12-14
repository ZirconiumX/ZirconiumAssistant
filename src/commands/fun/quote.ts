import type { Command } from '../types.js'

export interface Quote {
  text: string
  author: string
}

export const QUOTES: Quote[] = [
  { text: 'The best way to predict the future is to invent it.', author: 'Alan Kay' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { text: "It always seems impossible until it's done.", author: 'Nelson Mandela' },
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: 'In the middle of difficulty lies opportunity.', author: 'Albert Einstein' },
  { text: 'Talk is cheap. Show me the code.', author: 'Linus Torvalds' },
  { text: 'Stay hungry, stay foolish.', author: 'Steve Jobs' },
  { text: 'What we think, we become.', author: 'Buddha' },
  { text: 'The journey of a thousand miles begins with one step.', author: 'Lao Tzu' },
  { text: 'Do or do not. There is no try.', author: 'Yoda' },
]

function pickQuote(): Quote {
  const index = Math.floor(Math.random() * QUOTES.length)
  return QUOTES[index] ?? QUOTES[0]!
}

export const quoteCommand: Command = {
  name: 'quote',
  aliases: ['quotes'],
  category: 'utility',
  description: 'Share a random inspirational quote.',
  cooldown: 2,
  async run(ctx) {
    const quote = pickQuote()
    await ctx.reply(`💬 _"${quote.text}"_\n- ${quote.author}`)
  },
}
