import { describe, expect, it } from 'vitest'
import { formatINR, plural } from './format'

describe('formatINR', () => {
  it('groups the Indian way and shows paise only when present', () => {
    expect(formatINR(0)).toBe('₹0')
    expect(formatINR(1234567)).toBe('₹12,34,567')
    expect(formatINR(615496.2)).toBe('₹6,15,496.20')
    expect(formatINR(10258.27)).toBe('₹10,258.27')
  })

  it('uses a true minus sign for negatives', () => {
    expect(formatINR(-2500)).toBe('−₹2,500')
    expect(formatINR(-0.001)).toBe('₹0')
  })
})

describe('plural', () => {
  it('adds an s except for one', () => {
    expect(plural(1, 'day')).toBe('1 day')
    expect(plural(240, 'month')).toBe('240 months')
  })
})
