const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const withPaise = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Indian-grouped rupees: 1234567 → "₹12,34,567", 1234567.5 → "₹12,34,567.50".
 * Paise are shown only when there are any, and then always as two digits;
 * negatives use a true minus sign.
 */
export const formatINR = (amount: number): string => {
  const magnitude = Math.round(Math.abs(amount) * 100) / 100
  const digits = Number.isInteger(magnitude) ? whole.format(magnitude) : withPaise.format(magnitude)
  return `${amount < 0 && magnitude !== 0 ? '−' : ''}₹${digits}`
}

/** Grouped integer in the reader's locale: 10728 → "10,728". */
export const formatCount = (value: number): string => value.toLocaleString()

/** "1 day" / "3 days". */
export const plural = (count: number, unit: string): string =>
  `${formatCount(count)} ${unit}${count === 1 ? '' : 's'}`
