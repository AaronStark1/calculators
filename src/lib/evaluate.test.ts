import { describe, expect, it } from 'vitest'
import { ERROR, evaluate, safeEvaluate } from './evaluate'

describe('evaluate', () => {
  it('follows operator precedence and brackets', () => {
    expect(evaluate('2+3*4')).toBe(14)
    expect(evaluate('(2+3)*4')).toBe(20)
    expect(evaluate('10-4-3')).toBe(3)
    expect(evaluate('2*(3+(4-1))/3')).toBe(4)
  })

  it('handles decimals, unary signs, whitespace and remainder', () => {
    expect(evaluate('.5+1.')).toBe(1.5)
    expect(evaluate('-3*-2')).toBe(6)
    expect(evaluate(' 7 % 4 ')).toBe(3)
    expect(evaluate('-(2+3)')).toBe(-5)
  })

  it('rejects anything outside the whitelist', () => {
    for (const input of ['alert(1)', '2**x', 'window', '1;2', '1e3', '[1]', '2^3', '']) {
      expect(() => evaluate(input)).toThrow()
    }
  })

  it('rejects malformed expressions', () => {
    for (const input of ['2+', '*3', '(2+3', '2+3)', '1.2.3', '.', '()', '2 3', '(1)(2)', '5/']) {
      expect(() => evaluate(input)).toThrow()
    }
  })

  it('rejects division and remainder by zero', () => {
    expect(() => evaluate('1/0')).toThrow()
    expect(() => evaluate('0/0')).toThrow()
    expect(() => evaluate('5%0')).toThrow()
    expect(() => evaluate('1/(2-2)')).toThrow()
  })
})

describe('safeEvaluate', () => {
  it('formats results and trims floating-point noise', () => {
    expect(safeEvaluate('0.1+0.2')).toBe('0.3')
    expect(safeEvaluate('10/4')).toBe('2.5')
    expect(safeEvaluate('0*-1')).toBe('0')
  })

  it('returns "Error" instead of throwing, Infinity or NaN', () => {
    expect(safeEvaluate('1/0')).toBe(ERROR)
    expect(safeEvaluate('2+')).toBe(ERROR)
    expect(safeEvaluate('alert(1)')).toBe(ERROR)
    expect(safeEvaluate('')).toBe(ERROR)
  })
})
