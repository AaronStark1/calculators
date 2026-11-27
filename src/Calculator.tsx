import { useEffect, useReducer, useRef, useState } from 'react'
import { Button } from '@mui/material'
import ToolPage from './ToolPage'
import { SPECTRAL } from './constants'
import { ERROR, safeEvaluate } from './lib/evaluate'
import { usePageTitle } from './usePageTitle'
import './Calculator.css'

/** Longest expression the display accepts. */
const MAX_LENGTH = 96
/** How long a keypad button stays lit after its keyboard key is pressed. */
const FLASH_MS = 130

type Action =
  | { type: 'input'; char: string }
  | { type: 'delete' }
  | { type: 'clear' }
  | { type: 'evaluate' }

interface State {
  /** The expression being typed, or the result once evaluated. */
  expression: string
  /** The expression that produced the current result or error. */
  history: string
  /** True while `expression` is a freshly computed result. */
  evaluated: boolean
  error: boolean
}

const INITIAL: State = { expression: '', history: '', evaluated: false, error: false }

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'clear':
      return INITIAL
    case 'delete':
      // A result or an error is cleared as a whole, not edited digit by digit.
      if (state.error || state.evaluated) return INITIAL
      return { ...state, expression: state.expression.slice(0, -1) }
    case 'input': {
      // After an error anything starts over; after a result an operator
      // continues from it while a digit, point or bracket starts over.
      const continues = state.evaluated && /[+\-*/%]/.test(action.char)
      const base = state.error || (state.evaluated && !continues) ? '' : state.expression
      if (base.length >= MAX_LENGTH) return state
      return { expression: base + action.char, history: '', evaluated: false, error: false }
    }
    case 'evaluate': {
      if (state.error || state.expression.trim() === '') return state
      const result = safeEvaluate(state.expression)
      const history = `${state.expression} =`
      return result === ERROR
        ? { expression: '', history, evaluated: false, error: true }
        : { expression: result, history, evaluated: true, error: false }
    }
  }
}

type KeyKind = 'digit' | 'operator' | 'function' | 'equals'

interface Key {
  /** Stable identifier; also what the keyboard handler flashes. */
  id: string
  /** Glyph on the button. */
  label: string
  /** Accessible name, where the glyph alone does not say it. */
  name?: string
  kind: KeyKind
  action: Action
  /** CSS grid-area for the keys that span more than one cell. */
  area?: string
}

const input = (char: string, kind: KeyKind, label = char, name?: string): Key => ({
  id: char,
  label,
  name,
  kind,
  action: { type: 'input', char },
})

/** 5 × 5 grid, row by row; `=` is two cells square, `0` two cells wide. */
const KEYS: readonly Key[] = [
  { id: 'AC', label: 'AC', name: 'All clear', kind: 'function', action: { type: 'clear' } },
  { id: 'DEL', label: 'DEL', name: 'Delete', kind: 'function', action: { type: 'delete' } },
  input('(', 'operator', '(', 'Open parenthesis'),
  input(')', 'operator', ')', 'Close parenthesis'),
  input('%', 'operator', '%', 'Modulo'),

  input('7', 'digit'),
  input('8', 'digit'),
  input('9', 'digit'),
  input('/', 'operator', '÷', 'Divide'),
  input('*', 'operator', '×', 'Multiply'),

  input('4', 'digit'),
  input('5', 'digit'),
  input('6', 'digit'),
  input('-', 'operator', '−', 'Minus'),
  input('+', 'operator', '+', 'Plus'),

  input('1', 'digit'),
  input('2', 'digit'),
  input('3', 'digit'),
  { id: '=', label: '=', name: 'Equals', kind: 'equals', action: { type: 'evaluate' }, area: 'equals' },

  { ...input('0', 'digit'), area: 'zero' },
  input('.', 'digit', '.', 'Decimal point'),
]

/** Keyboard key → keypad key id. */
const keyIdFor = (key: string): string | null => {
  if (/^[\d.+\-*/%()]$/.test(key)) return key
  if (key === 'Enter' || key === '=') return '='
  if (key === 'Backspace') return 'DEL'
  if (key === 'Escape') return 'AC'
  return null
}

const KEY_BY_ID = new Map(KEYS.map((key) => [key.id, key]))

const baseKeySx = { height: '100%', minWidth: 0, padding: 0, fontSize: 18, fontWeight: 400 }
const keySx: Record<KeyKind, { color?: string; fontSize?: number; letterSpacing?: string }> = {
  digit: {},
  operator: { color: 'var(--muted)', fontSize: 20 },
  function: { color: SPECTRAL.amber, fontSize: 14, letterSpacing: '.04em' },
  equals: { fontSize: 22 },
}

/** `*`, `/` and `-` as the typographic signs the keypad prints. */
const pretty = (expression: string) =>
  expression.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−')

const Calculator = () => {
  usePageTitle('Arithmetic — calc')

  const [state, dispatch] = useReducer(reducer, INITIAL)
  const [flashed, setFlashed] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const flashTimer = useRef(0)

  // Keyboard input: digits and operators append, Enter (or =) evaluates,
  // Backspace deletes, Escape clears.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const id = keyIdFor(event.key)
      const key = id ? KEY_BY_ID.get(id) : undefined
      if (!key) return

      const target = event.target instanceof Element ? event.target : null
      // Typing in a field, or in the command palette or the menu, is not ours.
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      // Enter on a focused link or button elsewhere on the page (the nav) must
      // still activate that control rather than press "=".
      const control = target?.closest('a, button')
      if (event.key === 'Enter' && control && !rootRef.current?.contains(control)) return

      // Also stops Enter from "clicking" whichever keypad button has focus,
      // and "/" from opening the browser's quick find.
      event.preventDefault()
      dispatch(key.action)
      setFlashed(key.id)
      window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setFlashed(null), FLASH_MS)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(flashTimer.current)
    }
  }, [])

  const shown = state.error ? ERROR : pretty(state.expression) || '0'

  return (
    <ToolPage
      eyebrow="Arithmetic"
      title="Calculator"
      sub="Type or tap an expression. Brackets, decimals and remainders included."
      size="compact"
    >
      <div className="calc" ref={rootRef}>
        <div
          className={`calc-display${state.error ? ' error' : ''}`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          aria-label="Display"
        >
          <span className="calc-history">{pretty(state.history)}</span>
          <span className="calc-value">{shown}</span>
        </div>

        <div className="keypad" role="group" aria-label="Keypad">
          {KEYS.map((key) => (
            <Button
              key={key.id}
              type="button"
              variant={key.kind === 'equals' ? 'contained' : 'outlined'}
              aria-label={key.name}
              className={flashed === key.id ? 'flash' : undefined}
              style={key.area ? { gridArea: key.area } : undefined}
              sx={{ ...baseKeySx, ...keySx[key.kind] }}
              onClick={() => dispatch(key.action)}
            >
              {key.label}
            </Button>
          ))}
        </div>

        <p className="calc-hint">
          <kbd>Enter</kbd> equals <span aria-hidden="true">·</span> <kbd>⌫</kbd> delete{' '}
          <span aria-hidden="true">·</span> <kbd>Esc</kbd> clear
        </p>
      </div>
    </ToolPage>
  )
}

export default Calculator
