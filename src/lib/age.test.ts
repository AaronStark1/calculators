import { describe, expect, it } from 'vitest'
import { calculateAge, parseISODate, toISODate } from './age'

const date = (iso: string) => parseISODate(iso)!

describe('parseISODate / toISODate', () => {
  it('round-trips a local calendar date', () => {
    const parsed = date('1996-02-29')
    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual([1996, 1, 29])
    expect(toISODate(parsed)).toBe('1996-02-29')
  })

  it('rejects dates that do not exist', () => {
    expect(parseISODate('2023-02-30')).toBeNull()
    expect(parseISODate('2023-13-01')).toBeNull()
    expect(parseISODate('')).toBeNull()
    expect(parseISODate('12/05/1990')).toBeNull()
  })
})

describe('calculateAge', () => {
  it('computes exact years, months and days', () => {
    expect(calculateAge(date('1990-05-15'), date('2024-05-15'))).toMatchObject({ years: 34, months: 0, days: 0 })
    expect(calculateAge(date('1990-05-15'), date('2024-05-14'))).toMatchObject({ years: 33, months: 11, days: 29 })
    expect(calculateAge(date('2000-01-20'), date('2024-03-05'))).toMatchObject({ years: 24, months: 1, days: 14 })
  })

  it('never yields negative days across a short month', () => {
    // Born on the 31st; February has no 31st to borrow from.
    expect(calculateAge(date('2023-01-31'), date('2023-03-01'))).toMatchObject({ years: 0, months: 1, days: 1 })
    expect(calculateAge(date('2000-08-31'), date('2024-03-01'))).toMatchObject({ years: 23, months: 6, days: 1 })
  })

  it('reports total days, weekday of birth and the next birthday', () => {
    const age = calculateAge(date('2000-01-01'), date('2000-12-31'))!
    expect(age.totalDays).toBe(365) // 2000 is a leap year
    expect(age.bornOn).toBe('Saturday')
    expect(age.nextBirthdayIn).toBe(1)
    expect(calculateAge(date('1990-06-10'), date('2024-06-10'))!.nextBirthdayIn).toBe(0)
  })

  it('accepts today and rejects the future', () => {
    expect(calculateAge(date('2024-06-10'), date('2024-06-10'))).toMatchObject({ years: 0, months: 0, days: 0, totalDays: 0 })
    expect(calculateAge(date('2024-06-11'), date('2024-06-10'))).toBeNull()
  })
})
