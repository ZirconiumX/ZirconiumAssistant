import { describe, expect, it } from 'vitest'
import { CalculationError, evaluateExpression, formatNumber } from '../../src/core/calculator.js'

describe('evaluateExpression', () => {
  it('respects operator precedence', () => {
    expect(evaluateExpression('1 + 2 * 3')).toBe(7)
    expect(evaluateExpression('10 - 4 / 2')).toBe(8)
  })

  it('supports parentheses', () => {
    expect(evaluateExpression('(1 + 2) * 3')).toBe(9)
    expect(evaluateExpression('((2))')).toBe(2)
  })

  it('supports unary operators', () => {
    expect(evaluateExpression('-2 + 5')).toBe(3)
    expect(evaluateExpression('-(2 + 3)')).toBe(-5)
  })

  it('treats power as right-associative and tighter than unary minus', () => {
    expect(evaluateExpression('2 ^ 3 ^ 2')).toBe(512)
    expect(evaluateExpression('-2 ^ 2')).toBe(-4)
    expect(evaluateExpression('2 ^ -2')).toBe(0.25)
  })

  it('supports modulo', () => {
    expect(evaluateExpression('10 % 3')).toBe(1)
  })

  it('rejects division by zero', () => {
    expect(() => evaluateExpression('1 / 0')).toThrow(CalculationError)
    expect(() => evaluateExpression('5 % 0')).toThrow(CalculationError)
  })

  it('rejects malformed expressions', () => {
    expect(() => evaluateExpression('')).toThrow(CalculationError)
    expect(() => evaluateExpression('1 +')).toThrow(CalculationError)
    expect(() => evaluateExpression('(1 + 2')).toThrow(CalculationError)
    expect(() => evaluateExpression('1 2')).toThrow(CalculationError)
    expect(() => evaluateExpression('1.2.3')).toThrow(CalculationError)
  })

  it('rejects overly deep nesting', () => {
    expect(() => evaluateExpression('('.repeat(40) + '1' + ')'.repeat(40))).toThrow(/nested too deeply/)
  })

  it('rejects overly long input', () => {
    expect(() => evaluateExpression('1+'.repeat(150) + '1')).toThrow(/too long/)
  })
})

describe('formatNumber', () => {
  it('formats integers as-is', () => {
    expect(formatNumber(7)).toBe('7')
  })

  it('trims floating point noise', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3')
    expect(formatNumber(1 / 3)).toBe('0.333333333333')
  })
})
