/** Budget arithmetic and its browser-storage persistence. */

import { formatINR } from './format'

export const EXPENSE_CATEGORIES = [
  { id: 'rent', label: 'Rent/Mortgage', placeholder: '15000' },
  { id: 'groceries', label: 'Groceries & Food', placeholder: '8000' },
  { id: 'transportation', label: 'Transportation', placeholder: '3000' },
  { id: 'entertainment', label: 'Entertainment & Leisure', placeholder: '2000' },
  { id: 'other', label: 'Other Expenses', placeholder: '1000' },
] as const

export type ExpenseId = (typeof EXPENSE_CATEGORIES)[number]['id']
export type BudgetField = 'income' | ExpenseId
/** Raw field text, exactly as typed. */
export type BudgetValues = Record<BudgetField, string>

const FIELDS: readonly BudgetField[] = ['income', ...EXPENSE_CATEGORIES.map(({ id }) => id)]

export const EMPTY_BUDGET: BudgetValues = {
  income: '',
  rent: '',
  groceries: '',
  transportation: '',
  entertainment: '',
  other: '',
}

/** Field text → amount; blank, malformed and negative entries count as 0. */
export const parseAmount = (text: string): number => {
  const amount = parseFloat(text)
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

/** True when the field holds something that cannot be used as an amount. */
export const isInvalidAmount = (text: string): boolean => {
  if (text.trim() === '') return false
  const amount = Number(text)
  return !Number.isFinite(amount) || amount < 0
}

export type BudgetState = 'empty' | 'saving' | 'balanced' | 'over'

export interface BudgetSummary {
  income: number
  expenses: number
  /** Income − expenses. */
  balance: number
  /** Share of income spent, 0–100 (pinned at 100 when over budget). */
  spentPct: number
  state: BudgetState
  message: string
}

export const summarise = (values: BudgetValues): BudgetSummary => {
  const income = parseAmount(values.income)
  const expenses = EXPENSE_CATEGORIES.reduce((total, { id }) => total + parseAmount(values[id]), 0)
  const balance = income - expenses
  const spentPct = income > 0 ? Math.min(100, (expenses / income) * 100) : expenses > 0 ? 100 : 0

  if (income === 0 && expenses === 0) {
    return {
      income, expenses, balance, spentPct,
      state: 'empty',
      message: 'Enter your income and expenses to track your budget.',
    }
  }
  if (balance < 0) {
    return {
      income, expenses, balance, spentPct,
      state: 'over',
      message: `Over budget by ${formatINR(-balance)}`,
    }
  }
  if (balance === 0) {
    return {
      income, expenses, balance, spentPct,
      state: 'balanced',
      message: 'Perfectly balanced — every rupee is accounted for.',
    }
  }
  const savedPct = Math.round((balance / income) * 1000) / 10
  return {
    income, expenses, balance, spentPct,
    state: 'saving',
    message: `Saving ${savedPct}% of your income`,
  }
}

/* ---- Persistence ------------------------------------------------------- */

// Storage can be unavailable (private browsing, disabled cookies, a full
// quota). The budget then simply works for the lifetime of the page.

const USERNAME_KEY = 'username'
const budgetKey = (username: string) => `calc.budget:${username.trim().toLowerCase()}`

/** The name given on the first visit of this browser session, if any. */
export const loadUsername = (): string | null => {
  try {
    const name = window.sessionStorage.getItem(USERNAME_KEY)?.trim()
    return name ? name : null
  } catch {
    return null
  }
}

export const saveUsername = (username: string): void => {
  try {
    window.sessionStorage.setItem(USERNAME_KEY, username)
  } catch {
    // See above.
  }
}

export const clearUsername = (): void => {
  try {
    window.sessionStorage.removeItem(USERNAME_KEY)
  } catch {
    // See above.
  }
}

/** The budget last saved under this name; empty when there is none. */
export const loadBudget = (username: string): BudgetValues => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(budgetKey(username)) ?? 'null')
    if (typeof stored !== 'object' || stored === null) return EMPTY_BUDGET
    const record = stored as Record<string, unknown>
    const values = { ...EMPTY_BUDGET }
    for (const field of FIELDS) {
      const value = record[field]
      if (typeof value === 'string') values[field] = value
    }
    return values
  } catch {
    return EMPTY_BUDGET
  }
}

/** Saves the budget under this name; an all-blank budget removes the entry. */
export const saveBudget = (username: string, values: BudgetValues): void => {
  try {
    if (FIELDS.every((field) => values[field] === '')) {
      window.localStorage.removeItem(budgetKey(username))
    } else {
      window.localStorage.setItem(budgetKey(username), JSON.stringify(values))
    }
  } catch {
    // See above.
  }
}

export const clearBudget = (username: string): void => {
  try {
    window.localStorage.removeItem(budgetKey(username))
  } catch {
    // See above.
  }
}
