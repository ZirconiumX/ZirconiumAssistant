import { CalculationError, evaluateExpression, formatNumber } from '../../core/calculator.js'
import { fail, ok, type AgentTool } from './types.js'

export const calculateTool: AgentTool = {
  name: 'calculate',
  description: 'Evaluate an arithmetic expression. Supports + - * / % ^, parentheses and decimals.',
  parameters: {
    type: 'object',
    properties: {
      expression: { type: 'string', description: 'Expression to evaluate, e.g. (2 + 3) * 4' },
    },
    required: ['expression'],
    additionalProperties: false,
  },
  async run(args) {
    const expression = typeof args.expression === 'string' ? args.expression : ''
    if (!expression.trim()) return fail('expression is required')
    try {
      return ok(`${expression} = ${formatNumber(evaluateExpression(expression))}`)
    } catch (error) {
      if (error instanceof CalculationError) return fail(error.message)
      throw error
    }
  },
}
