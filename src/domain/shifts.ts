import { atWib, clock } from './time'

export const SHIFTS = {
  reguler: { name: 'Reguler', start: 8 * 60, end: 17 * 60 },
  pagi: { name: 'Pagi', start: 6 * 60, end: 14 * 60 },
  siang: { name: 'Siang', start: 14 * 60, end: 22 * 60 },
  malam: { name: 'Malam', start: 22 * 60, end: 30 * 60 },
} as const

export type ShiftCode = keyof typeof SHIFTS
export const SHIFT_CODES = Object.keys(SHIFTS) as ShiftCode[]

export const shiftWindow = (date: string, code: ShiftCode) => ({
  start: atWib(date, SHIFTS[code].start),
  end: atWib(date, SHIFTS[code].end),
})
export const shiftHours = (code: ShiftCode): string => `${clock(SHIFTS[code].start)}–${clock(SHIFTS[code].end)}`
