import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { Button } from '@mui/material'
import Field from './Field'
import ToolPage from './ToolPage'
import {
  EMPTY_BUDGET,
  EXPENSE_CATEGORIES,
  clearBudget,
  clearUsername,
  isInvalidAmount,
  loadBudget,
  loadUsername,
  saveBudget,
  saveUsername,
  summarise,
} from './lib/budget'
import type { BudgetField, BudgetValues } from './lib/budget'
import { formatINR } from './lib/format'
import { usePageTitle } from './usePageTitle'

const NAME_MAX_LENGTH = 24
const AMOUNT_ERROR = 'Enter an amount of 0 or more.'

interface NamePromptProps {
  onSubmit: (name: string) => void
}

/** First visit of a session: ask who the budget belongs to. */
const NamePrompt = ({ onSubmit }: NamePromptProps) => {
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter your name to continue.')
      return
    }
    onSubmit(trimmed)
  }

  return (
    <ToolPage
      eyebrow="Budget"
      title="What’s your name?"
      sub="Your budget is saved in this browser under your name, ready for your next visit."
    >
      <form className="tool-form" noValidate autoComplete="off" onSubmit={handleSubmit}>
        <Field
          id="budget-name"
          type="text"
          label="Name"
          placeholder="Aaron"
          value={name}
          onChange={(value) => {
            setName(value)
            setError(undefined)
          }}
          error={error}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="given-name"
          autoFocus
        />
        <div className="tool-actions">
          <Button type="submit" variant="contained">
            Let’s go
          </Button>
        </div>
      </form>
    </ToolPage>
  )
}

interface DashboardProps {
  username: string
  onSwitchUser: () => void
}

/** Income and expenses on the left, the live balance on the right. */
const Dashboard = ({ username, onSwitchUser }: DashboardProps) => {
  // Restores whatever was last saved under this name.
  const [values, setValues] = useState<BudgetValues>(() => loadBudget(username))

  useEffect(() => {
    saveBudget(username, values)
  }, [username, values])

  const setField = (field: BudgetField) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }))

  const handleClear = () => {
    clearBudget(username)
    setValues(EMPTY_BUDGET)
  }

  const errorFor = (field: BudgetField) =>
    isInvalidAmount(values[field]) ? AMOUNT_ERROR : undefined

  const summary = summarise(values)
  const tone = summary.balance > 0 ? ' positive' : summary.balance < 0 ? ' negative' : ''
  const spent = Math.round(summary.spentPct)
  const over = summary.state === 'over'

  const expenseField = (index: number) => {
    const category = EXPENSE_CATEGORIES[index]!
    return (
      <Field
        key={category.id}
        id={`budget-${category.id}`}
        label={category.label}
        prefix="₹"
        placeholder={category.placeholder}
        value={values[category.id]}
        onChange={setField(category.id)}
        error={errorFor(category.id)}
        min={0}
      />
    )
  }

  return (
    <ToolPage
      eyebrow="Budget"
      title={`Hi, ${username}.`}
      sub="Your monthly budget. The balance updates as you type and is saved in this browser."
      size="wide"
    >
      <div className="tool-columns">
        <form
          className="tool-form"
          noValidate
          autoComplete="off"
          onSubmit={(event) => event.preventDefault()}
        >
          <h2 className="section-label">Income</h2>
          <Field
            id="budget-income"
            label="Monthly Income"
            prefix="₹"
            placeholder="50000"
            value={values.income}
            onChange={setField('income')}
            error={errorFor('income')}
            min={0}
          />

          <hr className="rule" />

          <h2 className="section-label">Monthly expenses</h2>
          <div className="field-row">
            {expenseField(0)}
            {expenseField(1)}
          </div>
          <div className="field-row">
            {expenseField(2)}
            {expenseField(3)}
          </div>
          {expenseField(4)}

          <div className="tool-actions" style={{ alignItems: 'center' }}>
            <Button type="button" variant="outlined" onClick={handleClear}>
              Clear all
            </Button>
            <button type="button" className="text-btn" style={{ marginLeft: 8 }} onClick={onSwitchUser}>
              Not {username}? Switch name
            </button>
          </div>
        </form>

        <div className="panel sticky" aria-live="polite">
          <p className="panel-label">Remaining balance</p>
          <p className={`figure${tone}`}>{formatINR(summary.balance)}</p>
          <p className="figure-note">{summary.message}</p>

          {summary.state !== 'empty' && (
            <div className="ratio">
              <div
                className="ratio-bar"
                role="img"
                aria-label={
                  over ? 'Expenses exceed income.' : `${spent}% of income spent, ${100 - spent}% left.`
                }
                style={{
                  background: over
                    ? 'var(--crimson)'
                    : `linear-gradient(90deg, rgba(255,255,255,.32) ${summary.spentPct}%, var(--emerald) ${summary.spentPct}%)`,
                }}
              />
              <div className="ratio-legend" aria-hidden="true">
                <span style={{ '--swatch': over ? 'var(--crimson)' : 'rgba(255,255,255,.32)' } as CSSProperties}>
                  Spent {over ? 'over 100' : spent}%
                </span>
                {!over && (
                  <span style={{ '--swatch': 'var(--emerald)' } as CSSProperties}>
                    Left {100 - spent}%
                  </span>
                )}
              </div>
            </div>
          )}

          <dl className="rows">
            <div className="row">
              <dt>Income</dt>
              <dd>{formatINR(summary.income)}</dd>
            </div>
            <div className="row">
              <dt>Expenditure</dt>
              <dd>{formatINR(summary.expenses)}</dd>
            </div>
            <div className="row">
              <dt>Balance</dt>
              <dd>{formatINR(summary.balance)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </ToolPage>
  )
}

const BudgetCalculator = () => {
  usePageTitle('Budget — calc')

  // `sessionStorage.username`: asked for once per browser session.
  const [username, setUsername] = useState<string | null>(loadUsername)

  if (!username) {
    return (
      <NamePrompt
        onSubmit={(name) => {
          saveUsername(name)
          setUsername(name)
        }}
      />
    )
  }

  return (
    <Dashboard
      // A different name is a different budget: remount to load it.
      key={username}
      username={username}
      onSwitchUser={() => {
        clearUsername()
        setUsername(null)
      }}
    />
  )
}

export default BudgetCalculator
