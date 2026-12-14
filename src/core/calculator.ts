export class CalculationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CalculationError'
  }
}

const MAX_INPUT_LENGTH = 200
const MAX_DEPTH = 32

/**
 * Recursive descent parser for arithmetic expressions. Supports
 * `+ - * / % ^`, parentheses, unary signs and decimal numbers.
 *
 * Grammar:
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/' | '%') unary)*
 *   unary      := ('+' | '-') unary | power
 *   power      := primary ('^' unary)?
 *   primary    := number | '(' expression ')'
 */
class ExpressionParser {
  private index = 0
  private depth = 0

  constructor(private readonly input: string) {}

  parse(): number {
    const value = this.expression()
    this.skipSpaces()
    if (this.index < this.input.length) {
      throw new CalculationError(`Unexpected character "${this.input[this.index]}" at position ${this.index + 1}.`)
    }
    if (!Number.isFinite(value)) throw new CalculationError('The result is not a finite number.')
    return value
  }

  private expression(): number {
    let value = this.term()
    for (;;) {
      this.skipSpaces()
      const op = this.peek()
      if (op !== '+' && op !== '-') return value
      this.index++
      const right = this.term()
      value = op === '+' ? value + right : value - right
    }
  }

  private term(): number {
    let value = this.unary()
    for (;;) {
      this.skipSpaces()
      const op = this.peek()
      if (op !== '*' && op !== '/' && op !== '%') return value
      this.index++
      const right = this.unary()
      if ((op === '/' || op === '%') && right === 0) {
        throw new CalculationError('Division by zero.')
      }
      if (op === '*') value *= right
      else if (op === '/') value /= right
      else value %= right
    }
  }

  private unary(): number {
    this.skipSpaces()
    const op = this.peek()
    if (op === '+' || op === '-') {
      this.index++
      const value = this.unary()
      return op === '-' ? -value : value
    }
    return this.power()
  }

  private power(): number {
    const base = this.primary()
    this.skipSpaces()
    if (this.peek() === '^') {
      this.index++
      // Right-associative: 2 ^ 3 ^ 2 === 2 ^ (3 ^ 2).
      return base ** this.unary()
    }
    return base
  }

  private primary(): number {
    this.skipSpaces()
    if (this.peek() === '(') {
      this.index++
      this.depth++
      if (this.depth > MAX_DEPTH) throw new CalculationError('Expression is nested too deeply.')
      const value = this.expression()
      this.skipSpaces()
      if (this.peek() !== ')') throw new CalculationError('Missing closing parenthesis.')
      this.index++
      this.depth--
      return value
    }
    return this.number()
  }

  private number(): number {
    this.skipSpaces()
    const start = this.index
    while (this.index < this.input.length && /[0-9.]/.test(this.input[this.index] ?? '')) {
      this.index++
    }
    if (start === this.index) throw new CalculationError('Expected a number.')
    const raw = this.input.slice(start, this.index)
    const value = Number(raw)
    if (!Number.isFinite(value)) throw new CalculationError(`Invalid number "${raw}".`)
    return value
  }

  private peek(): string | undefined {
    return this.input[this.index]
  }

  private skipSpaces(): void {
    while (this.input[this.index] === ' ') this.index++
  }
}

/** Evaluates an arithmetic expression without using eval. */
export function evaluateExpression(input: string): number {
  if (input.length > MAX_INPUT_LENGTH) throw new CalculationError('Expression is too long.')
  return new ExpressionParser(input).parse()
}

/** Formats a result, trimming floating point noise (0.1 + 0.2 → "0.3"). */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  if (Number.isInteger(value)) return String(value)
  return String(Number.parseFloat(value.toPrecision(12)))
}
