/** Calendar age arithmetic. All dates are local-time midnights. */

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

/** Local date → `YYYY-MM-DD`, the value format of `<input type="date">`. */
export const toISODate = (date: Date): string =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/**
 * `YYYY-MM-DD` → local midnight, or `null` for anything that is not a real
 * calendar date. (`new Date('YYYY-MM-DD')` would parse as UTC and land on the
 * previous day in timezones west of Greenwich.)
 */
export const parseISODate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  // Two-digit years are otherwise read as 19xx.
  date.setFullYear(year)
  const real =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return real ? date : null
}

export interface Age {
  years: number
  months: number
  days: number
  /** Whole days between the two dates. */
  totalDays: number
  /** Day of the week of the birth date. */
  bornOn: string
  /** Days until the next birthday; 0 on the day itself. */
  nextBirthdayIn: number
}

/** Whole days from `from` to `to`, immune to daylight-saving shifts. */
const daysBetween = (from: Date, to: Date): number =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      DAY_MS,
  )

/**
 * Exact age on `today` for someone born on `birth`; `null` when the birth
 * date is in the future.
 *
 * Years, months and days are subtracted field by field, borrowing from the
 * month before `today` when the day goes negative and from the year when the
 * month does. When the birth day does not exist in that borrowed month (born
 * on the 31st, today 1 March) the monthly anniversary is taken as the month's
 * last day, so the day count can never go negative.
 */
export const calculateAge = (birth: Date, today: Date): Age | null => {
  const totalDays = daysBetween(birth, today)
  if (totalDays < 0) return null

  let years = today.getFullYear() - birth.getFullYear()
  let months = today.getMonth() - birth.getMonth()
  let days = today.getDate() - birth.getDate()

  if (days < 0) {
    months--
    const previousMonthLength = new Date(today.getFullYear(), today.getMonth(), 0).getDate()
    days = today.getDate() + Math.max(0, previousMonthLength - birth.getDate())
  }
  if (months < 0) {
    years--
    months += 12
  }

  // 29 February birthdays fall on 1 March in common years.
  const nextBirthday = new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
  if (daysBetween(today, nextBirthday) < 0) {
    nextBirthday.setFullYear(today.getFullYear() + 1, birth.getMonth(), birth.getDate())
  }

  return {
    years,
    months,
    days,
    totalDays,
    bornOn: WEEKDAYS[birth.getDay()]!,
    nextBirthdayIn: daysBetween(today, nextBirthday),
  }
}
