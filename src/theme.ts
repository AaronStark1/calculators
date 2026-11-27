import { createTheme } from '@mui/material/styles'
import { BMI_STATUS_COLORS, SPECTRAL } from './constants'

// Register the four BMI status colours as first-class theme palette entries so
// components can reference `theme.palette.bmi.*` instead of hardcoded hexes.
declare module '@mui/material/styles' {
  interface Palette {
    bmi: typeof BMI_STATUS_COLORS
  }
  interface PaletteOptions {
    bmi?: typeof BMI_STATUS_COLORS
  }
}

// The halo tokens. `src/styles/halo.css` declares the same values as CSS
// custom properties for the hand-written chrome; keep the two in step.
const tokens = {
  bg: '#151517',
  bg2: '#1b1b1e',
  ink: '#ededed',
  muted: '#a1a1a1',
  dim: '#6e6e73',
  line: 'rgba(255,255,255,.12)',
  lineStrong: 'rgba(255,255,255,.22)',
  chip: 'rgba(255,255,255,.04)',
  sans: '"Geist",ui-sans-serif,system-ui,sans-serif',
  serif: '"Newsreader","Times New Roman",serif',
} as const

const display = { fontFamily: tokens.serif, fontWeight: 400, letterSpacing: '-.02em' }
const focusRing = { outline: '2px solid #fff', outlineOffset: 3 }

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: tokens.ink, contrastText: tokens.bg },
    secondary: { main: tokens.muted },
    info: { main: SPECTRAL.cyan },
    success: { main: SPECTRAL.emerald },
    warning: { main: SPECTRAL.amber },
    error: { main: SPECTRAL.crimson },
    background: { default: tokens.bg, paper: tokens.bg2 },
    text: { primary: tokens.ink, secondary: tokens.muted, disabled: tokens.dim },
    divider: tokens.line,
    bmi: BMI_STATUS_COLORS,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: tokens.sans,
    h1: display,
    h2: display,
    h3: display,
    h4: display,
    h5: display,
    h6: display,
    button: { fontFamily: tokens.sans, fontWeight: 500, textTransform: 'none' },
  },
  components: {
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: { root: { '&.Mui-focusVisible': focusRing } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { height: 40, padding: '0 16px', fontSize: 14, borderRadius: 8 },
        contained: { '&:hover': { backgroundColor: '#fff' } },
        outlined: {
          borderColor: tokens.line,
          backgroundColor: tokens.chip,
          '&:hover': {
            borderColor: tokens.lineStrong,
            backgroundColor: 'rgba(255,255,255,.08)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiFilledInput: {
      defaultProps: { disableUnderline: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          border: `1px solid ${tokens.line}`,
          backgroundColor: tokens.chip,
          transition: 'border-color .2s, background-color .2s',
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,.06)',
            borderColor: tokens.lineStrong,
          },
          '&.Mui-focused': {
            backgroundColor: 'rgba(255,255,255,.06)',
            borderColor: 'rgba(255,255,255,.55)',
          },
          '&.Mui-error': { borderColor: SPECTRAL.crimson },
        },
        // No floating label is used, so drop the space reserved for one.
        input: {
          padding: '14px 14px',
          fontSize: 16,
          '&::placeholder': { color: tokens.dim, opacity: 1 },
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { margin: '6px 2px 0', fontSize: 12.5, lineHeight: 1.4 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: tokens.chip,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.line },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: tokens.lineStrong },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255,255,255,.55)',
            borderWidth: 1,
          },
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { border: `1px solid ${tokens.line}`, backgroundColor: tokens.bg2 },
      },
    },
    MuiMenuItem: {
      styleOverrides: { root: { fontSize: 14, '&.Mui-focusVisible': { outline: 'none' } } },
    },
    MuiAlert: {
      styleOverrides: {
        root: { border: `1px solid ${tokens.line}`, borderRadius: 8, fontSize: 14 },
        standardError: {
          backgroundColor: 'rgba(255,51,85,.08)',
          borderColor: 'rgba(255,51,85,.35)',
          color: tokens.ink,
        },
      },
    },
  },
})
