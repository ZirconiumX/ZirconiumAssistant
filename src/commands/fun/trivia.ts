import type { Command } from '../types.js'

export interface TriviaEntry {
  question: string
  answer: string
}

export const TRIVIA: TriviaEntry[] = [
  { question: 'Which planet is known as the Red Planet?', answer: 'Mars' },
  { question: 'What is the largest ocean on Earth?', answer: 'The Pacific Ocean' },
  { question: 'Who painted the Mona Lisa?', answer: 'Leonardo da Vinci' },
  { question: 'What is the chemical symbol for gold?', answer: 'Au' },
  { question: 'How many continents are there on Earth?', answer: 'Seven' },
  { question: 'What is the fastest land animal?', answer: 'The cheetah' },
  { question: 'In which year did the first human land on the Moon?', answer: '1969' },
  { question: 'What is the capital of Japan?', answer: 'Tokyo' },
  { question: 'How many sides does a hexagon have?', answer: 'Six' },
  { question: 'What is the largest mammal in the world?', answer: 'The blue whale' },
]

function pickTrivia(): TriviaEntry {
  const index = Math.floor(Math.random() * TRIVIA.length)
  return TRIVIA[index] ?? TRIVIA[0]!
}

export const triviaCommand: Command = {
  name: 'trivia',
  aliases: ['quiz'],
  category: 'utility',
  description: 'Ask a random trivia question with the answer revealed.',
  cooldown: 3,
  async run(ctx) {
    const entry = pickTrivia()
    await ctx.reply(`🧠 *Trivia time!*\n\n${entry.question}\n\n*Answer:* ${entry.answer}`)
  },
}
