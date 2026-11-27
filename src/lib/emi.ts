/** Equated Monthly Instalment arithmetic. */

export interface EmiResult {
  /** Monthly instalment, rounded to 2 decimal places. */
  emi: number
  /** Number of monthly instalments. */
  months: number
  /** EMI × months. */
  totalPayment: number
  /** Total payment − principal. */
  totalInterest: number
  /** Share of the total payment that repays principal, 0–100. */
  principalPct: number
}

const round2 = (value: number) => Math.round(value * 100) / 100

/**
 * EMI = [P × R × (1+R)^N] / [(1+R)^N − 1]
 * where R = annual rate / 12 / 100 and N = tenure in months.
 *
 * Returns `null` unless every input is a positive number and the result is
 * finite.
 */
export const calculateEmi = (
  principal: number,
  annualRatePct: number,
  tenureYears: number,
): EmiResult | null => {
  const monthlyRate = annualRatePct / 12 / 100
  const months = Math.round(tenureYears * 12)
  if (!(principal > 0) || !(monthlyRate > 0) || !(months >= 1)) return null

  const growth = Math.pow(1 + monthlyRate, months)
  const emi = round2((principal * monthlyRate * growth) / (growth - 1))
  if (!Number.isFinite(emi) || emi <= 0) return null

  const totalPayment = round2(emi * months)
  return {
    emi,
    months,
    totalPayment,
    totalInterest: round2(totalPayment - principal),
    principalPct: Math.min(100, (principal / totalPayment) * 100),
  }
}
