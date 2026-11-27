import { describe, expect, it } from 'vitest'
import { calculateEmi } from './emi'

describe('calculateEmi', () => {
  it('applies the standard EMI formula', () => {
    // ₹5,00,000 at 8.5% for 5 years.
    const result = calculateEmi(500000, 8.5, 5)!
    expect(result.emi).toBeCloseTo(10258.27, 2)
    expect(result.months).toBe(60)
    expect(result.totalPayment).toBeCloseTo(result.emi * 60, 2)
    expect(result.totalInterest).toBeCloseTo(result.totalPayment - 500000, 2)
    expect(result.principalPct).toBeCloseTo((500000 / result.totalPayment) * 100, 6)
  })

  it('returns null unless every input is greater than zero', () => {
    expect(calculateEmi(0, 8.5, 5)).toBeNull()
    expect(calculateEmi(500000, 0, 5)).toBeNull()
    expect(calculateEmi(500000, 8.5, 0)).toBeNull()
    expect(calculateEmi(-1, 8.5, 5)).toBeNull()
    expect(calculateEmi(NaN, 8.5, 5)).toBeNull()
  })

  it('returns null rather than Infinity or NaN for runaway values', () => {
    expect(calculateEmi(1e300, 1e300, 1e6)).toBeNull()
  })
})
