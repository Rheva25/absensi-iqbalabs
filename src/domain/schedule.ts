import type { ShiftCode } from './shifts'
import { weekday } from './time'

export type EmployeeSchedule = { defaultShift: ShiftCode; workdays: number[] }
export type ShiftOverride = { shift: ShiftCode | 'off'; onHoliday: boolean }
export type DayPlan =
  | { kind: 'work'; shift: ShiftCode; onHoliday: boolean }
  | { kind: 'holiday'; name: string }
  | { kind: 'off' }

/** Libur mengalahkan jadwal, kecuali jadwal yang sengaja dibuat untuk hari libur (piket). */
export function resolveDay(input: {
  date: string
  employee: EmployeeSchedule
  override: ShiftOverride | null
  holidayName: string | null
}): DayPlan {
  const { override, holidayName, employee, date } = input
  if (holidayName !== null && !(override && override.onHoliday && override.shift !== 'off')) return { kind: 'holiday', name: holidayName }
  if (override) {
    return override.shift === 'off' ? { kind: 'off' } : { kind: 'work', shift: override.shift, onHoliday: holidayName !== null }
  }
  return employee.workdays.includes(weekday(date)) ? { kind: 'work', shift: employee.defaultShift, onHoliday: false } : { kind: 'off' }
}
