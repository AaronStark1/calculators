import { useState } from 'react'
import type { FormEvent } from 'react'
import { Alert, Button } from '@mui/material'
import Field from './Field'
import ToolPage from './ToolPage'
import { calculateAge, parseISODate, toISODate } from './lib/age'
import type { Age } from './lib/age'
import { formatCount, plural } from './lib/format'
import { usePageTitle } from './usePageTitle'

/** Earliest date of birth the picker offers. */
const MIN_DOB = '1900-01-01'

interface Result {
  /** The name as it was when the age was calculated. */
  name: string
  age: Age
}

const AgeCalculator = () => {
  usePageTitle('Age — calc')

  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<Result | null>(null)
  // Upper bound of the date picker; re-read on every calculation as well, so
  // a page left open past midnight still validates against the real today.
  const [maxDob, setMaxDob] = useState(() => toISODate(new Date()))

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault()
    const today = new Date()
    setMaxDob(toISODate(today))

    const fail = (message: string) => {
      setError(message)
      setResult(null)
    }
    if (dob === '') return fail('Enter your date of birth.')
    const birth = parseISODate(dob)
    if (!birth) return fail('Enter a valid date.')
    if (dob < MIN_DOB) return fail('Enter a date from 1900 onwards.')
    const age = calculateAge(birth, today)
    if (!age) return fail('Date of birth can’t be in the future.')

    setError(undefined)
    setResult({ name: name.trim(), age })
  }

  const handleReset = () => {
    setName('')
    setDob('')
    setError(undefined)
    setResult(null)
  }

  return (
    <ToolPage
      eyebrow="Age"
      title="How old, exactly?"
      sub="Your age in years, months and days, down to today."
      size="wide"
    >
      <div className="tool-columns">
        <div>
          <form className="tool-form" noValidate autoComplete="off" onSubmit={handleCalculate}>
            <Field
              id="age-name"
              type="text"
              label="Name (optional)"
              placeholder="Aaron"
              value={name}
              onChange={setName}
              maxLength={40}
              autoComplete="given-name"
            />
            <Field
              id="age-dob"
              type="date"
              label="Date of birth"
              value={dob}
              onChange={setDob}
              error={error}
              min={MIN_DOB}
              max={maxDob}
              autoComplete="bday"
            />
            <div className="tool-actions">
              <Button type="submit" variant="contained">
                Calculate age
              </Button>
              <Button type="button" variant="outlined" onClick={handleReset}>
                Reset
              </Button>
            </div>
          </form>

          {error && (
            <Alert severity="error" className="tool-alert">
              {error}
            </Alert>
          )}
        </div>

        {/* Always mounted so screen readers announce a result when it appears. */}
        <div className="panel" aria-live="polite">
          {result ? (
            <div className="rise">
              <p className="age-line">
                {result.name ? `Hi ${result.name}, you are ` : 'You are '}
                <strong>
                  {result.age.years} {result.age.years === 1 ? 'yr' : 'yrs'}, {result.age.months} mo,{' '}
                  {result.age.days} d
                </strong>{' '}
                old
              </p>
              <dl className="rows compact">
                <div className="row">
                  <dt>Total days lived</dt>
                  <dd>{formatCount(result.age.totalDays)}</dd>
                </div>
                <div className="row">
                  <dt>Born on a</dt>
                  <dd>{result.age.bornOn}</dd>
                </div>
                <div className="row">
                  <dt>Next birthday</dt>
                  <dd>
                    {result.age.nextBirthdayIn === 0
                      ? 'Today — happy birthday!'
                      : `in ${plural(result.age.nextBirthdayIn, 'day')}`}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <>
              <p className="panel-label">Your age</p>
              <p className="panel-empty">
                Enter a date of birth and your exact age appears here, with the total days
                you’ve lived and the weekday you were born on.
              </p>
            </>
          )}
        </div>
      </div>
    </ToolPage>
  )
}

export default AgeCalculator
