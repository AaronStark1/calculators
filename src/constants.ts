// Centralised domain constants. The theme re-exports the colours so that a
// single change here updates the calculators and the MUI theme together.

/** The four spectral accents of the halo palette. */
export const SPECTRAL = {
  cyan: '#00d4ff',
  emerald: '#00f090',
  amber: '#ffb020',
  crimson: '#ff3355',
} as const

export const BMI_STATUS_COLORS = {
  underweight: SPECTRAL.cyan,
  normal: SPECTRAL.emerald,
  overweight: SPECTRAL.amber,
  obesity: SPECTRAL.crimson,
} as const

// Sanity bounds for human height/weight.
export const HEIGHT_MIN_CM = 30
export const HEIGHT_MAX_CM = 300
export const WEIGHT_MIN_KG = 1
export const WEIGHT_MAX_KG = 500

// The spectral gauge maps BMI linearly onto this range; values beyond either
// end pin to the edge of the bar.
export const BMI_GAUGE_MIN = 15
export const BMI_GAUGE_MAX = 35
/** Classification thresholds marked beneath the gauge. */
export const BMI_THRESHOLDS = [18.5, 25, 30] as const

export const REPO_URL = 'https://github.com/AaronStark1/calculators'

export interface Tool {
  /** Route path. */
  readonly to: string
  /** Short name used by the nav, the command palette and the landing tabs. */
  readonly label: string
  /** One-line description shown beside the label. */
  readonly hint: string
  /** Landing page command line for this tool. */
  readonly cmd: string
  /** One-sentence description shown on the landing showcase card. */
  readonly description: string
  /**
   * One of the four spectral accents — the dominant colour for this tool's card.
   * Chosen to give each tool a unique identity within the shared palette.
   */
  readonly accent: 'cyan' | 'emerald' | 'amber' | 'crimson'
}

/** The five calculators, in the order they are listed everywhere. */
export const TOOLS: readonly Tool[] = [
  {
    to: '/bmi',
    label: 'Biometrics',
    hint: 'Body Mass Index (BMI)',
    cmd: 'Calculate Body Mass Index with spectral gamut gauge →',
    description:
      'Enter weight and height to instantly place your BMI on a continuous spectral scale — with a glowing pip that tracks exactly where you fall across the four clinical tiers.',
    accent: 'emerald',
  },
  {
    to: '/calculator',
    label: 'Arithmetic',
    hint: 'Expression calculator',
    cmd: 'Evaluate expressions with safe, keyboard-driven parsing →',
    description:
      'A full-featured expression calculator with keyboard support, operator precedence, parentheses, and a safe parser — no eval(), no crashes, no surprises.',
    accent: 'cyan',
  },
  {
    to: '/age',
    label: 'Age',
    hint: 'Years, months and days',
    cmd: 'Exact age in years, months and days since birth →',
    description:
      'Your precise age in years, months, days — plus total days lived and the weekday you were born on. Personalised greeting if you give your name.',
    accent: 'amber',
  },
  {
    to: '/budget',
    label: 'Budget',
    hint: 'Income vs. expenses',
    cmd: 'Track income vs. expenses and remaining balance →',
    description:
      "Set your monthly income and five expense categories. The remaining balance updates live with every keystroke — green when you're saving, red when you're over.",
    accent: 'crimson',
  },
  {
    to: '/emi',
    label: 'EMI',
    hint: 'Monthly loan repayment',
    cmd: 'Monthly loan repayment via the standard EMI formula →',
    description:
      'Standard EMI formula with monthly repayment, total interest, and an animated principal-to-interest breakdown bar. No login, no data stored.',
    accent: 'amber',
  },
]
