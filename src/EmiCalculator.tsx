import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { Alert, Button } from '@mui/material'
import Field from './Field'
import ToolPage from './ToolPage'
import { SPECTRAL } from './constants'
import { calculateEmi } from './lib/emi'
import type { EmiResult } from './lib/emi'
import { formatINR, plural } from './lib/format'
import { usePageTitle } from './usePageTitle'

interface Errors {
  amount?: string
  rate?: string
  tenure?: string
  /** A problem with the combination rather than with one field. */
  form?: string
}

const positive = (value: number, message: string) =>
  Number.isFinite(value) && value > 0 ? undefined : message

const EmiCalculator = () => {
  usePageTitle('EMI — calc')

  const [amount, setAmount] = useState('')
  const [rate, setRate] = useState('')
  const [tenure, setTenure] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [result, setResult] = useState<EmiResult | null>(null)
  const messages = [errors.amount, errors.rate, errors.tenure, errors.form].filter(Boolean)

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault()
    const principal = parseFloat(amount)
    const annualRate = parseFloat(rate)
    const years = parseFloat(tenure)
    const next: Errors = {
      amount: positive(principal, 'Loan amount must be greater than 0.'),
      rate: positive(annualRate, 'Interest rate must be greater than 0.'),
      tenure:
        positive(years, 'Loan tenure must be greater than 0.') ??
        (Math.round(years * 12) < 1 ? 'Loan tenure must be at least one month.' : undefined),
    }
    if (next.amount || next.rate || next.tenure) {
      setErrors(next)
      setResult(null)
      return
    }
    const emi = calculateEmi(principal, annualRate, years)
    setErrors(emi ? {} : { form: 'These values are too large to calculate. Try a lower rate or a shorter tenure.' })
    setResult(emi)
  }

  const handleReset = () => {
    setAmount('')
    setRate('')
    setTenure('')
    setErrors({})
    setResult(null)
  }

  const principalPct = result ? Math.round(result.principalPct * 10) / 10 : 0
  const interestPct = Math.round((100 - principalPct) * 10) / 10

  return (
    <ToolPage
      eyebrow="EMI"
      title="Loan Repayment"
      sub="Your equated monthly instalment, and what the loan costs in total."
    >
      <form className="tool-form" noValidate autoComplete="off" onSubmit={handleCalculate}>
        <Field
          id="emi-amount"
          label="Loan Amount"
          prefix="₹"
          placeholder="500000"
          value={amount}
          onChange={setAmount}
          error={errors.amount}
          min={0}
        />
        <div className="field-row">
          <Field
            id="emi-rate"
            label="Annual Interest Rate"
            suffix="%"
            placeholder="8.5"
            value={rate}
            onChange={setRate}
            error={errors.rate}
            min={0}
          />
          <Field
            id="emi-tenure"
            label="Loan Tenure"
            suffix="years"
            placeholder="5"
            value={tenure}
            onChange={setTenure}
            error={errors.tenure}
            min={0}
          />
        </div>

        <div className="tool-actions">
          <Button type="submit" variant="contained">
            Calculate EMI
          </Button>
          <Button type="button" variant="outlined" onClick={handleReset}>
            Reset
          </Button>
        </div>
      </form>

      {messages.length > 0 && (
        <Alert severity="error" className="tool-alert">
          {messages.length === 1 ? messages[0] : 'Loan amount, interest rate and tenure must all be greater than 0.'}
        </Alert>
      )}

      {/* Always mounted so screen readers announce a result when it appears. */}
      <div aria-live="polite">
        {result && (
          <div className="tool-result rise">
            <p className="panel-label">Monthly EMI</p>
            <p className="figure">{formatINR(result.emi)}</p>
            <p className="figure-note">for {plural(result.months, 'month')}</p>

            <dl className="rows">
              <div className="row">
                <dt>Total Payment</dt>
                <dd>{formatINR(result.totalPayment)}</dd>
              </div>
              <div className="row">
                <dt>Total Interest</dt>
                <dd>{formatINR(result.totalInterest)}</dd>
              </div>
            </dl>

            <div className="ratio">
              <div
                className="ratio-bar"
                role="img"
                aria-label={`Principal ${principalPct}% of the total payment, interest ${interestPct}%.`}
                style={{
                  background: `linear-gradient(90deg, ${SPECTRAL.emerald} ${result.principalPct}%, ${SPECTRAL.crimson} ${result.principalPct}%)`,
                }}
              />
              <div className="ratio-legend" aria-hidden="true">
                <span style={{ '--swatch': SPECTRAL.emerald } as CSSProperties}>
                  Principal {principalPct}%
                </span>
                <span style={{ '--swatch': SPECTRAL.crimson } as CSSProperties}>
                  Interest {interestPct}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPage>
  )
}

export default EmiCalculator
