import type { HTMLAttributes } from 'react'
import { FilledInput, FormControl, FormHelperText, InputAdornment } from '@mui/material'

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'number' | 'text' | 'date'
  /** Unit shown inside the field: before the value ("₹") or after it ("kg"). */
  prefix?: string
  suffix?: string
  placeholder?: string
  /** Inline validation message; its presence puts the field in the error state. */
  error?: string
  min?: number | string
  max?: number | string
  step?: number | string
  maxLength?: number
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete?: string
  autoFocus?: boolean
}

/** A labelled halo input: label above, unit inside, error message beneath. */
const Field = ({
  id,
  label,
  value,
  onChange,
  type = 'number',
  prefix,
  suffix,
  placeholder,
  error,
  min,
  max,
  step,
  maxLength,
  inputMode,
  autoComplete = 'off',
  autoFocus,
}: FieldProps) => (
  // `hiddenLabel` tells MUI no floating label needs room inside the input.
  <FormControl fullWidth hiddenLabel variant="filled" error={Boolean(error)}>
    <label className="field-label" htmlFor={id}>
      {label}
    </label>
    <FilledInput
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
      startAdornment={prefix && <InputAdornment position="start">{prefix}</InputAdornment>}
      endAdornment={suffix && <InputAdornment position="end">{suffix}</InputAdornment>}
      aria-describedby={error ? `${id}-error` : undefined}
      sx={prefix ? { '& .MuiFilledInput-input': { paddingLeft: 0 } } : undefined}
      inputProps={{
        min,
        max,
        step: step ?? (type === 'number' ? 'any' : undefined),
        maxLength,
        autoComplete,
        inputMode: inputMode ?? (type === 'number' ? 'decimal' : undefined),
      }}
    />
    {error && <FormHelperText id={`${id}-error`}>{error}</FormHelperText>}
  </FormControl>
)

export default Field
