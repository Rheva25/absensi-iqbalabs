/** Zona waktu perusahaan: WIB (UTC+7), tanpa waktu musim panas. */
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR
const WIB_OFFSET = 7 * HOUR

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`)
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const wibDate = (ms: number): string => fromUtc(ms + WIB_OFFSET)
export const wibMinutes = (ms: number): number => Math.floor(((ms + WIB_OFFSET) % DAY) / MINUTE)
export const atWib = (date: string, minutes: number): number => toUtc(date) - WIB_OFFSET + minutes * MINUTE

export const addDays = (date: string, n: number): string => fromUtc(toUtc(date) + n * DAY)
export const daysBetween = (start: string, end: string): number => Math.round((toUtc(end) - toUtc(start)) / DAY)
/** 0 = Minggu … 6 = Sabtu */
export const weekday = (date: string): number => new Date(toUtc(date)).getUTCDay()
/** Senin pada minggu tanggal tersebut */
export const startOfWeek = (date: string): string => addDays(date, -((weekday(date) + 6) % 7))
export const yearOf = (date: string): number => Number(date.slice(0, 4))

export function eachDate(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const ms = toUtc(value)
  return !Number.isNaN(ms) && fromUtc(ms) === value
}

export const isMonth = (value: string): boolean => isDate(`${value}-01`)
export const monthStart = (month: string): string => `${month}-01`
export const addMonths = (month: string, n: number): string => {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}
export const monthEnd = (month: string): string => addDays(monthStart(addMonths(month, 1)), -1)

export const clock = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`
}
export const timeOf = (ms: number): string => clock(wibMinutes(ms))
export const parseClock = (value: string): number | null => {
  const m = /^([01]\d|2[0-3])[:.]([0-5]\d)$/.exec(value)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export const dayName = (date: string): string => HARI[weekday(date)]!
export const monthName = (month: string): string => `${BULAN[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`
export const longDate = (date: string): string => `${dayName(date)}, ${mediumDate(date)}`
export const mediumDate = (date: string): string =>
  `${Number(date.slice(8))} ${BULAN[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
export const shortDate = (date: string): string => `${Number(date.slice(8))} ${BULAN[Number(date.slice(5, 7)) - 1]!.slice(0, 3)}`
export const dateRange = (start: string, end: string): string =>
  start === end ? mediumDate(start) : `${shortDate(start)}${yearOf(start) === yearOf(end) ? '' : ` ${yearOf(start)}`} – ${shortDate(end)} ${yearOf(end)}`
export const duration = (minutes: number): string => {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return [h ? `${h} jam` : '', m || !h ? `${m} menit` : ''].filter(Boolean).join(' ')
}
