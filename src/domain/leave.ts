import type { Check } from './attendance'
import type { RequestStatus } from './approval'
import type { DayPlan } from './schedule'
import { daysBetween, eachDate, isDate, yearOf } from './time'

export const LEAVE_TYPES = {
  tahunan: 'Cuti tahunan',
  sakit: 'Sakit',
  izin: 'Izin',
  melahirkan: 'Cuti melahirkan',
  tanpa_upah: 'Cuti tanpa upah',
} as const
export type LeaveType = keyof typeof LEAVE_TYPES
export const usesBalance = (type: LeaveType): boolean => type === 'tahunan'
/** Sakit dan izin sering baru dilaporkan sesudahnya. */
const BACKDATE_DAYS: Record<LeaveType, number> = { tahunan: 0, sakit: 7, izin: 7, melahirkan: 7, tanpa_upah: 0 }
export const MAX_RANGE_DAYS = 120

export const workdaysIn = (start: string, end: string, plan: (date: string) => DayPlan): string[] =>
  eachDate(start, end).filter((date) => plan(date).kind === 'work')

export type LeaveDay = { date: string; charged: boolean; status: RequestStatus }
export type Balance = { quota: number; used: number; reserved: number; remaining: number }

export function balance(quota: number, days: LeaveDay[], year: number): Balance {
  const charged = days.filter((d) => d.charged && yearOf(d.date) === year)
  const used = charged.filter((d) => d.status === 'approved').length
  const reserved = charged.filter((d) => d.status === 'pending_manager' || d.status === 'pending_hr').length
  return { quota, used, reserved, remaining: quota - used - reserved }
}

export const countByYear = (dates: string[]): Record<number, number> => {
  const out: Record<number, number> = {}
  for (const d of dates) out[yearOf(d)] = (out[yearOf(d)] ?? 0) + 1
  return out
}

export function validateLeave(input: {
  type: LeaveType
  start: string
  end: string
  today: string
  reason: string
  hasAttachment: boolean
  workdays: string[]
  active: { start: string; end: string }[]
  remainingByYear: Record<number, number>
}): Check {
  const { type, start, end, today, workdays } = input
  const no = (message: string): Check => ({ ok: false, message })
  if (!isDate(start) || !isDate(end)) return no('Pilih tanggal mulai dan selesai.')
  if (end < start) return no('Tanggal selesai tidak boleh sebelum tanggal mulai.')
  if (daysBetween(start, end) >= MAX_RANGE_DAYS) return no(`Rentang paling lama ${MAX_RANGE_DAYS} hari.`)
  const late = daysBetween(start, today)
  if (late > BACKDATE_DAYS[type]) {
    return no(BACKDATE_DAYS[type] ? `Tanggal mulai paling lambat ${BACKDATE_DAYS[type]} hari yang lalu.` : 'Tanggal mulai sudah lewat.')
  }
  if (!input.reason.trim()) return no('Isi alasan pengajuan.')
  if (!workdays.length) return no('Tidak ada hari kerja pada rentang ini, jadi tidak perlu mengajukan cuti.')
  if (input.active.some((r) => r.start <= end && start <= r.end)) return no('Tanggal ini bertumpuk dengan pengajuan cuti lain yang masih aktif.')
  if (type === 'sakit' && workdays.length > 1 && !input.hasAttachment) return no('Lampiran surat dokter wajib untuk sakit lebih dari 1 hari.')
  if (usesBalance(type)) {
    for (const [year, need] of Object.entries(countByYear(workdays))) {
      const left = input.remainingByYear[Number(year)] ?? 0
      if (need > left) return no(`Saldo cuti ${year} tidak cukup: perlu ${need} hari, tersisa ${Math.max(0, left)} hari.`)
    }
  }
  return { ok: true }
}
