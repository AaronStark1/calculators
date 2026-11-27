import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { Alert, Button } from '@mui/material'
import Field from './Field'
import ToolPage from './ToolPage'
import { calculateBMI, getBMIStatus } from './lib/bmi'
import {
  BMI_GAUGE_MAX,
  BMI_GAUGE_MIN,
  BMI_THRESHOLDS,
  HEIGHT_MAX_CM,
  HEIGHT_MIN_CM,
  WEIGHT_MAX_KG,
  WEIGHT_MIN_KG,
} from './constants'
import { usePageTitle } from './usePageTitle'
import './BMICalculator.css'

/** Position along the gauge, 0–100%, clamped at both ends. */
const gaugePercent = (bmi: number) =>
  Math.min(100, Math.max(0, ((bmi - BMI_GAUGE_MIN) / (BMI_GAUGE_MAX - BMI_GAUGE_MIN)) * 100))

/** Inline message for a field, or `undefined` when its value is usable. */
const validate = (value: number, min: number, max: number, unit: string) => {
  if (Number.isNaN(value) || value <= 0) return 'Enter a positive number.'
  if (value < min || value > max) return `Must be between ${min} and ${max} ${unit}.`
  return undefined
}

interface Errors {
  weight?: string
  height?: string
}

const BMICalculator = () => {
  usePageTitle('Biometrics — calc')

  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [bmiResult, setBmiResult] = useState<number | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const hasError = Boolean(errors.weight || errors.height)

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault()
    const parsedWeight = parseFloat(weight)
    const parsedHeight = parseFloat(height)
    const next: Errors = {
      weight: validate(parsedWeight, WEIGHT_MIN_KG, WEIGHT_MAX_KG, 'kg'),
      height: validate(parsedHeight, HEIGHT_MIN_CM, HEIGHT_MAX_CM, 'cm'),
    }
    setErrors(next)
    setBmiResult(next.weight || next.height ? null : calculateBMI(parsedWeight, parsedHeight))
  }

  const handleReset = () => {
    setHeight('')
    setWeight('')
    setBmiResult(null)
    setErrors({})
  }

  // Guard the pure helper so no stale status/colour is ever in scope when no
  // result exists.
  const bmiInfo = bmiResult !== null ? getBMIStatus(bmiResult) : null

  return (
    <ToolPage
      eyebrow="Biometrics"
      title="Calculate Your BMI"
      sub="Body Mass Index, placed on a continuous spectral scale."
    >
      <form className="tool-form" noValidate autoComplete="off" onSubmit={handleCalculate}>
        <div className="field-row">
          <Field
            id="bmi-weight"
            label="Weight"
            suffix="kg"
            placeholder="70"
            value={weight}
            onChange={setWeight}
            error={errors.weight}
            min={WEIGHT_MIN_KG}
            max={WEIGHT_MAX_KG}
          />
          <Field
            id="bmi-height"
            label="Height"
            suffix="cm"
            placeholder="175"
            value={height}
            onChange={setHeight}
            error={errors.height}
            min={HEIGHT_MIN_CM}
            max={HEIGHT_MAX_CM}
          />
        </div>

        <div className="tool-actions">
          <Button type="submit" variant="contained">
            Calculate BMI
          </Button>
          <Button type="button" variant="outlined" onClick={handleReset}>
            Reset
          </Button>
        </div>
      </form>

      {hasError && (
        <Alert severity="error" className="tool-alert">
          Enter valid values (height {HEIGHT_MIN_CM}–{HEIGHT_MAX_CM} cm, weight{' '}
          {WEIGHT_MIN_KG}–{WEIGHT_MAX_KG} kg).
        </Alert>
      )}

      {/* Always mounted so screen readers announce a result when it appears. */}
      <div aria-live="polite">
        {bmiInfo && bmiResult !== null && (
          <div
            className="tool-result rise"
            style={
              {
                '--status': bmiInfo.color,
                '--pos': `${gaugePercent(bmiResult)}%`,
              } as CSSProperties
            }
          >
            <p className="bmi-value">
              Your BMI is: <span>{bmiResult}</span>
            </p>
            <p className="bmi-status">
              <span className="sr-only">Status: </span>
              <span style={{ color: bmiInfo.color }}>
                {bmiInfo.symbol} {bmiInfo.status}
              </span>
            </p>

            <div
              className="gauge"
              role="img"
              aria-label={`BMI ${bmiResult} on a scale from ${BMI_GAUGE_MIN} to ${BMI_GAUGE_MAX}; thresholds at ${BMI_THRESHOLDS.join(', ')}.`}
            >
              <div className="gauge-bar">
                <span className="gauge-pip" />
              </div>
              <div className="gauge-ticks" aria-hidden="true">
                {BMI_THRESHOLDS.map((threshold) => (
                  <span key={threshold} style={{ left: `${gaugePercent(threshold)}%` }}>
                    {threshold}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPage>
  )
}

export default BMICalculator
