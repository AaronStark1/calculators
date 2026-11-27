/**
 * Safe arithmetic evaluation for the calculator.
 *
 * Input is first checked against a strict whitelist — digits, whitespace,
 * `+ - * / % . ( )` and nothing else — and then evaluated by a small
 * recursive-descent parser. No `eval`, no `Function` constructor: the
 * expression is never handed to the JavaScript engine as code, so there is no
 * dynamic execution to sandbox (and nothing for a strict CSP to block).
 *
 * Grammar (operators and precedence match JavaScript; `%` is remainder):
 *
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/' | '%') unary)*
 *   unary      := ('+' | '-') unary | primary
 *   primary    := number | '(' expression ')'
 *   number     := digits ['.' [digits]] | '.' digits
 */

/** Everything an expression may contain. */
export const ALLOWED_CHARACTERS = /^[\d\s+\-*/.()%]+$/

/** What the display shows for anything that cannot be evaluated. */
export const ERROR = 'Error'

const isDigit = (char: string | undefined): char is string =>
  char !== undefined && char >= '0' && char <= '9'

/**
 * Evaluates an arithmetic expression. Throws on anything outside the
 * whitelist, on malformed input, and on results that are not finite numbers
 * (division by zero, remainder by zero, overflow).
 */
export const evaluate = (expression: string): number => {
  if (!ALLOWED_CHARACTERS.test(expression)) throw new SyntaxError('Unsupported character')

  let position = 0

  const skipWhitespace = () => {
    while (/\s/.test(expression[position] ?? '')) position++
  }
  const peek = () => {
    skipWhitespace()
    return expression[position]
  }

  const parseNumber = (): number => {
    const start = position
    while (isDigit(expression[position])) position++
    if (expression[position] === '.') {
      position++
      while (isDigit(expression[position])) position++
    }
    const literal = expression.slice(start, position)
    if (literal === '' || literal === '.') throw new SyntaxError('Expected a number')
    return Number(literal)
  }

  const parsePrimary = (): number => {
    if (peek() === '(') {
      position++
      const value = parseExpression()
      if (peek() !== ')') throw new SyntaxError('Expected a closing parenthesis')
      position++
      return value
    }
    return parseNumber()
  }

  const parseUnary = (): number => {
    const sign = peek()
    if (sign === '+' || sign === '-') {
      position++
      const value = parseUnary()
      return sign === '-' ? -value : value
    }
    return parsePrimary()
  }

  const parseTerm = (): number => {
    let value = parseUnary()
    for (;;) {
      const operator = peek()
      if (operator !== '*' && operator !== '/' && operator !== '%') return value
      position++
      const right = parseUnary()
      if (operator === '*') {
        value *= right
      } else {
        if (right === 0) throw new RangeError('Division by zero')
        value = operator === '/' ? value / right : value % right
      }
    }
  }

  function parseExpression(): number {
    let value = parseTerm()
    for (;;) {
      const operator = peek()
      if (operator !== '+' && operator !== '-') return value
      position++
      const right = parseTerm()
      value = operator === '+' ? value + right : value - right
    }
  }

  const result = parseExpression()
  // Anything left over ("2 3", "(1)(2)", a stray ")") is malformed.
  if (peek() !== undefined) throw new SyntaxError('Unexpected input')
  if (!Number.isFinite(result)) throw new RangeError('Result is not finite')
  return result
}

/** Trims binary floating-point noise: 0.1 + 0.2 displays as 0.3. */
export const formatResult = (value: number): string => {
  const rounded = Number(value.toPrecision(12))
  // Avoid showing "-0".
  return String(rounded === 0 ? 0 : rounded)
}

/** Evaluates for display: the formatted result, or `"Error"`. Never throws. */
export const safeEvaluate = (expression: string): string => {
  try {
    return formatResult(evaluate(expression))
  } catch {
    return ERROR
  }
}
