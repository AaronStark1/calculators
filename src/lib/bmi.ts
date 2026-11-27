import { BMI_STATUS_COLORS } from '../constants'

export type BMILevel = keyof typeof BMI_STATUS_COLORS

export interface BMIStatus {
  level: BMILevel
  status: string
  color: string
  /** Non-colour cue so the result is not communicated by colour alone. */
  symbol: string
}

/** BMI = kg / m², rounded to one decimal place. */
export const calculateBMI = (weightKg: number, heightCm: number): number => {
  const heightM = heightCm / 100
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10
}

/**
 * < 18.5 underweight · 18.5–24.9 normal · 25–29.9 overweight · ≥ 30 obesity.
 * Written as half-open ranges so an unrounded value (24.95) cannot fall
 * through a gap between bands.
 */
export const getBMIStatus = (bmi: number): BMIStatus => {
  if (bmi < 18.5) {
    return { level: 'underweight', status: 'Underweight', color: BMI_STATUS_COLORS.underweight, symbol: '↓' }
  }
  if (bmi < 25) {
    return { level: 'normal', status: 'Normal weight', color: BMI_STATUS_COLORS.normal, symbol: '✓' }
  }
  if (bmi < 30) {
    return { level: 'overweight', status: 'Overweight', color: BMI_STATUS_COLORS.overweight, symbol: '↑' }
  }
  return { level: 'obesity', status: 'Obesity', color: BMI_STATUS_COLORS.obesity, symbol: '!' }
}
