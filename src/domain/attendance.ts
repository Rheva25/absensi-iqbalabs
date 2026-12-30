import type { LeaveType } from './leave'
import type { DayPlan } from './schedule'
import { shiftWindow } from './shifts'
import { addDays, HOUR, MINUTE, timeOf, wibDate } from './time'

export type AttendanceRecord = { checkIn: number | null; breakStart: number | null; breakEnd: number | null; checkOut: number | null }
export type EventType = 'in' | 'break_start' | 'break_end' | 'out'
export const EVENT_LABEL: Record<EventType, string> = {
  in: 'Absen masuk', break_start: 'Mulai istirahat', break_end: 'Selesai istirahat', out: 'Absen pulang',
}

export type DayStatus =
  | 'hadir' | 'terlambat' | 'pulang_cepat' | 'tidak_lengkap' | 'cuti' | 'sakit' | 'izin' | 'libur' | 'alpa'
  | 'belum' | 'off'
export type DayResult = { status: DayStatus; lateMin: number; earlyMin: number }

/** Batas menunggu absen pulang setelah shift berakhir. */
export const CHECKOUT_GRACE = 6 * HOUR
export const OFFLINE_LIMIT = 24 * HOUR
const CLOCK_SKEW = 2 * MINUTE

const leaveStatus = (type: LeaveType): DayStatus => (type === 'sakit' ? 'sakit' : type === 'izin' ? 'izin' : 'cuti')

export function dayStatus(input: {
  date: string
  plan: DayPlan
  record: AttendanceRecord | null
  leave: LeaveType | null
  now: number
  toleranceMin: number
}): DayResult {
  const { plan, record, leave, now, date, toleranceMin } = input
  const plain = (status: DayStatus): DayResult => ({ status, lateMin: 0, earlyMin: 0 })

  if (!record?.checkIn) {
    if (plan.kind === 'holiday') return plain('libur')
    if (plan.kind === 'off') return plain('off')
    if (leave) return plain(leaveStatus(leave))
    return plain(now >= shiftWindow(date, plan.shift).end ? 'alpa' : 'belum')
  }
  // Tetap hadir walaupun jadwalnya kemudian diubah menjadi libur.
  if (plan.kind !== 'work') return plain('hadir')

  const { start, end } = shiftWindow(date, plan.shift)
  const late = Math.floor((record.checkIn - start) / MINUTE)
  const lateMin = late > toleranceMin ? late : 0
  const earlyMin = record.checkOut !== null && record.checkOut < end ? Math.ceil((end - record.checkOut) / MINUTE) : 0
  const status: DayStatus =
    record.checkOut === null && now > end + CHECKOUT_GRACE ? 'tidak_lengkap' : lateMin ? 'terlambat' : earlyMin ? 'pulang_cepat' : 'hadir'
  return { status, lateMin, earlyMin }
}

/** Menentukan absen ini milik tanggal kerja kemarin (shift malam) atau hari ini. */
export function activeWorkDate(input: { now: number; yesterday: { plan: DayPlan; record: AttendanceRecord | null } }): string {
  const today = wibDate(input.now)
  const date = addDays(today, -1)
  const { plan, record } = input.yesterday
  if (plan.kind !== 'work' || record?.checkOut) return today
  const { end } = shiftWindow(date, plan.shift)
  const stillRunning = input.now < end
  const waitingCheckout = !!record?.checkIn && input.now <= end + CHECKOUT_GRACE
  return stillRunning || waitingCheckout ? date : today
}

export type Check = { ok: true } | { ok: false; message: string }
const no = (message: string): Check => ({ ok: false, message })

export function checkEvent(input: {
  type: EventType
  at: number
  date: string
  plan: DayPlan
  record: AttendanceRecord | null
  leave: LeaveType | null
}): Check {
  const { type, at, plan, leave, date } = input
  const r = input.record ?? { checkIn: null, breakStart: null, breakEnd: null, checkOut: null }

  if (type === 'in') {
    if (r.checkIn) return no(`Anda sudah absen masuk pukul ${timeOf(r.checkIn)}.`)
    if (plan.kind === 'holiday') return no(`Hari ini libur: ${plan.name}.`)
    if (plan.kind === 'off') return no('Anda tidak punya jadwal kerja hari ini.')
    if (leave) return no('Anda sedang cuti atau izin pada tanggal ini.')
    if (at >= shiftWindow(date, plan.shift).end) return no('Shift sudah berakhir. Ajukan koreksi absen.')
    return { ok: true }
  }

  if (!r.checkIn) return no('Anda belum absen masuk.')
  if (r.checkOut) return no(`Anda sudah absen pulang pukul ${timeOf(r.checkOut)}.`)
  if (at < Math.max(r.checkIn, r.breakStart ?? 0, r.breakEnd ?? 0)) return no('Waktu absen lebih awal dari catatan sebelumnya.')
  const onBreak = r.breakStart !== null && r.breakEnd === null
  if (type === 'break_start') return r.breakStart ? no('Istirahat hari ini sudah dicatat.') : { ok: true }
  if (type === 'break_end') return onBreak ? { ok: true } : no('Anda tidak sedang istirahat.')
  return onBreak ? no('Selesaikan istirahat sebelum absen pulang.') : { ok: true }
}

export function checkOfflineTime(at: number, now: number): Check {
  if (now - at > OFFLINE_LIMIT) return no('Absen offline ini sudah lewat 24 jam. Ajukan koreksi absen.')
  if (at - now > CLOCK_SKEW) return no('Jam perangkat Anda lebih cepat dari jam server. Periksa pengaturan waktu.')
  return { ok: true }
}

export function workedMinutes(r: AttendanceRecord): number {
  if (!r.checkIn || !r.checkOut) return 0
  const rest = r.breakStart && r.breakEnd ? r.breakEnd - r.breakStart : 0
  return Math.max(0, Math.floor((r.checkOut - r.checkIn - rest) / MINUTE))
}
