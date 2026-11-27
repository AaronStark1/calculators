import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_BUDGET, clearBudget, loadBudget, saveBudget, summarise } from './budget'
import type { BudgetValues } from './budget'

const budget = (values: Partial<BudgetValues>): BudgetValues => ({ ...EMPTY_BUDGET, ...values })

describe('summarise', () => {
  it('asks for input while everything is blank', () => {
    expect(summarise(EMPTY_BUDGET)).toMatchObject({ state: 'empty', balance: 0 })
  })

  it('reports the share of income saved', () => {
    const summary = summarise(budget({ income: '50000', rent: '15000', groceries: '8000', other: '2000' }))
    expect(summary).toMatchObject({ income: 50000, expenses: 25000, balance: 25000, state: 'saving' })
    expect(summary.message).toBe('Saving 50% of your income')
  })

  it('reports how far over budget the expenses are', () => {
    const summary = summarise(budget({ income: '10000', rent: '12500' }))
    expect(summary).toMatchObject({ balance: -2500, state: 'over', spentPct: 100 })
    expect(summary.message).toBe('Over budget by ₹2,500')
  })

  it('treats blank, malformed and negative entries as zero', () => {
    expect(summarise(budget({ income: '1000', rent: '-50', groceries: 'abc' }))).toMatchObject({
      expenses: 0,
      balance: 1000,
    })
  })
})

describe('persistence', () => {
  beforeEach(() => window.localStorage.clear())

  it('restores a saved budget by name, case-insensitively', () => {
    const values = budget({ income: '50000', rent: '15000' })
    saveBudget('Aaron', values)
    expect(loadBudget('aaron ')).toEqual(values)
    expect(loadBudget('Someone else')).toEqual(EMPTY_BUDGET)
  })

  it('clears a saved budget', () => {
    saveBudget('Aaron', budget({ income: '1' }))
    clearBudget('Aaron')
    expect(loadBudget('Aaron')).toEqual(EMPTY_BUDGET)
    expect(window.localStorage.length).toBe(0)
  })

  it('survives corrupt stored data', () => {
    window.localStorage.setItem('calc.budget:aaron', '{not json')
    expect(loadBudget('Aaron')).toEqual(EMPTY_BUDGET)
  })
})
