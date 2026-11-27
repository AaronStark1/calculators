import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import Calculator from './Calculator'

// jsdom has no canvas or WebGL context, so stub the visual background.
vi.mock('./webgl/PrismStage', () => ({ default: () => null }))

const display = () => screen.getByRole('status', { name: 'Display' })
const press = (...keys: string[]) => keys.forEach((key) => fireEvent.keyDown(document.body, { key }))
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('Calculator', () => {
  it('evaluates an expression entered with the keypad', () => {
    render(<Calculator />)
    for (const name of ['7', 'Multiply', 'Open parenthesis', '2', 'Plus', '4', 'Close parenthesis']) click(name)
    expect(display()).toHaveTextContent('7×(2+4)')
    click('Equals')
    expect(display()).toHaveTextContent('42')
  })

  it('is fully keyboard-driven: type, Enter, Backspace, Escape', () => {
    render(<Calculator />)
    press('1', '2', '+', '3', '0')
    expect(display()).toHaveTextContent('12+30')
    press('Backspace')
    expect(display()).toHaveTextContent('12+3')
    press('Enter')
    expect(display()).toHaveTextContent('15')
    press('Escape')
    expect(display()).toHaveTextContent(/^0$/)
  })

  it('shows "Error" for division by zero and malformed input, then recovers', () => {
    render(<Calculator />)
    press('8', '/', '0', 'Enter')
    expect(display()).toHaveTextContent('Error')
    press('2', '+', 'Enter')
    expect(display()).toHaveTextContent('Error')
    press('4', '*', '2', '=')
    expect(display()).toHaveTextContent('8')
  })

  it('DEL removes one character and AC clears everything', () => {
    render(<Calculator />)
    press('9', '9', '9')
    click('Delete')
    expect(display()).toHaveTextContent('99')
    click('All clear')
    expect(display()).toHaveTextContent(/^0$/)
  })

  it('leaves keys typed into other fields alone', () => {
    render(
      <>
        <input aria-label="elsewhere" />
        <Calculator />
      </>,
    )
    fireEvent.keyDown(screen.getByLabelText('elsewhere'), { key: '5' })
    expect(display()).toHaveTextContent(/^0$/)
  })
})
