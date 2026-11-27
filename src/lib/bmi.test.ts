import { describe, expect, it } from 'vitest'
import { calculateBMI, getBMIStatus } from './bmi'

describe('calculateBMI', () => {
  it('is weight / height², rounded to one decimal', () => {
    expect(calculateBMI(70, 175)).toBe(22.9)
    expect(calculateBMI(90, 180)).toBe(27.8)
  })
})

describe('getBMIStatus', () => {
  it('classifies each band with a non-colour symbol', () => {
    expect(getBMIStatus(18.4)).toMatchObject({ status: 'Underweight', symbol: '↓', color: '#00d4ff' })
    expect(getBMIStatus(18.5)).toMatchObject({ status: 'Normal weight', symbol: '✓', color: '#00f090' })
    expect(getBMIStatus(24.9)).toMatchObject({ status: 'Normal weight' })
    expect(getBMIStatus(25)).toMatchObject({ status: 'Overweight', symbol: '↑', color: '#ffb020' })
    expect(getBMIStatus(29.9)).toMatchObject({ status: 'Overweight' })
    expect(getBMIStatus(30)).toMatchObject({ status: 'Obesity', symbol: '!', color: '#ff3355' })
  })
})
