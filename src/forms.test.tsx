import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import AgeCalculator from './AgeCalculator'
import BMICalculator from './BMICalculator'
import BudgetCalculator from './BudgetCalculator'
import EmiCalculator from './EmiCalculator'
import { toISODate } from './lib/age'

// jsdom has no canvas or WebGL context, so stub the visual background.
vi.mock('./webgl/PrismStage', () => ({ default: () => null }))

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('BMICalculator', () => {
  it('shows an inline alert instead of window.alert on bad input', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    render(<BMICalculator />)
    type('Weight', '70')
    type('Height', '0')
    click(/calculate bmi/i)
    expect(screen.getByRole('alert')).toHaveTextContent(/enter valid values/i)
    expect(screen.queryByText(/your bmi is/i)).not.toBeInTheDocument()
    expect(alertSpy).not.toHaveBeenCalled()
    alertSpy.mockRestore()
  })

  it('announces the result with a non-colour status cue and positions the pip', () => {
    const { container } = render(<BMICalculator />)
    type('Weight', '70')
    type('Height', '175')
    click(/calculate bmi/i)
    expect(screen.getByText(/your bmi is/i)).toHaveTextContent('22.9')
    expect(screen.getByText(/✓ Normal weight/)).toBeInTheDocument()
    expect(screen.getByText(/your bmi is/i).closest('[aria-live="polite"]')).not.toBeNull()
    // (22.9 − 15) / (35 − 15) = 39.5%
    const result = container.querySelector<HTMLElement>('.tool-result')!
    expect(parseFloat(result.style.getPropertyValue('--pos'))).toBeCloseTo(39.5, 5)
  })
})

describe('AgeCalculator', () => {
  it('rejects a future date of birth inline', () => {
    render(<AgeCalculator />)
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    type('Date of birth', toISODate(tomorrow))
    click(/calculate age/i)
    expect(screen.getByRole('alert')).toHaveTextContent(/can’t be in the future/i)
    expect(screen.getByLabelText('Date of birth')).toHaveAttribute('max', toISODate(new Date()))
  })

  it('greets by name with years, months and days', () => {
    render(<AgeCalculator />)
    const birth = new Date()
    birth.setFullYear(birth.getFullYear() - 30)
    type(/name/i, 'Aaron')
    type('Date of birth', toISODate(birth))
    click(/calculate age/i)
    expect(screen.getByText(/hi aaron, you are/i)).toHaveTextContent('Hi Aaron, you are 30 yrs, 0 mo, 0 d old')
    expect(screen.getByText('Total days lived')).toBeInTheDocument()
    expect(screen.getByText('Born on a')).toBeInTheDocument()
  })
})

describe('BudgetCalculator', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.localStorage.clear()
  })

  it('asks for a name once, then updates the balance live and persists it', () => {
    const { unmount } = render(<BudgetCalculator />)
    expect(screen.getByRole('heading', { name: /what’s your name/i })).toBeInTheDocument()
    type('Name', 'Aaron')
    click(/let’s go/i)
    expect(window.sessionStorage.getItem('username')).toBe('Aaron')

    type('Monthly Income', '50000')
    type('Rent/Mortgage', '20000')
    expect(screen.getByText('Saving 60% of your income')).toBeInTheDocument()

    type('Other Expenses', '40000')
    expect(screen.getByText('Over budget by ₹10,000')).toBeInTheDocument()
    expect(screen.getAllByText('−₹10,000')[0]).toHaveClass('negative')

    // A return visit skips the prompt and restores every value.
    unmount()
    render(<BudgetCalculator />)
    expect(screen.getByRole('heading', { name: /hi, aaron/i })).toBeInTheDocument()
    expect(screen.getByLabelText('Monthly Income')).toHaveValue(50000)
    expect(screen.getByLabelText('Other Expenses')).toHaveValue(40000)

    click(/clear all/i)
    expect(screen.getByLabelText('Monthly Income')).toHaveValue(null)
    expect(window.localStorage.length).toBe(0)
  })
})

describe('EmiCalculator', () => {
  it('shows an inline error on an empty submit', () => {
    render(<EmiCalculator />)
    click(/calculate emi/i)
    expect(screen.getByRole('alert')).toHaveTextContent(/must all be greater than 0/i)
    expect(screen.queryByText('Monthly EMI')).not.toBeInTheDocument()
  })

  it('calculates the EMI with totals, and Reset clears everything', () => {
    render(<EmiCalculator />)
    type('Loan Amount', '500000')
    type('Annual Interest Rate', '8.5')
    type('Loan Tenure', '5')
    click(/calculate emi/i)
    expect(screen.getByText('₹10,258.27')).toBeInTheDocument()
    expect(screen.getByText('Total Payment')).toBeInTheDocument()
    expect(screen.getByText('Total Interest')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /principal .*% of the total payment/i })).toBeInTheDocument()

    click(/reset/i)
    expect(screen.queryByText('Monthly EMI')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Loan Amount')).toHaveValue(null)
  })
})
