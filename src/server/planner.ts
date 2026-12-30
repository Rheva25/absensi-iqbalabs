import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import { dayStatus, type DayResult } from '@/domain/attendance'
import type { LeaveType } from '@/domain/leave'
import { resolveDay, type DayPlan } from '@/domain/schedule'
import type { Conn } from './db'
import { attendance, employees, holidays, requests, shiftOverrides } from './schema'

export type Room = typeof import('./schema').rooms.$inferSelect
export type Employee = typeof employees.$inferSelect
export type Attendance = typeof attendance.$inferSelect
export type Ctx = { db: import('./db').Db; room: Room; me: Employee; now: number }

export const parseWorkdays = (value: string): number[] => value.split(',').filter(Boolean).map(Number)

export async function listEmployees(db: Conn, roomId: string): Promise<Employee[]> {
  return db.select().from(employees).where(eq(employees.roomId, roomId)).orderBy(employees.name)
}

export async function getEmployee(db: Conn, roomId: string, id: string): Promise<Employee | null> {
  const [row] = await db.select().from(employees).where(and(eq(employees.roomId, roomId), eq(employees.id, id)))
  return row ?? null
}

export async function holidayMap(db: Conn, roomId: string, start: string, end: string): Promise<Map<string, string>> {
  const rows = await db.select().from(holidays).where(and(eq(holidays.roomId, roomId), gte(holidays.date, start), lte(holidays.date, end)))
  return new Map(rows.map((h) => [h.date, h.name]))
}

const key = (employeeId: string, date: string) => `${employeeId}|${date}`

/** Memuat jadwal sekelompok karyawan sekaligus, lalu menjawab rencana per hari tanpa query tambahan. */
export async function loadPlanner(db: Conn, roomId: string, people: Employee[], start: string, end: string) {
  const ids = people.map((p) => p.id)
  const [overrides, off] = await Promise.all([
    ids.length
      ? db.select().from(shiftOverrides).where(and(eq(shiftOverrides.roomId, roomId), inArray(shiftOverrides.employeeId, ids), gte(shiftOverrides.date, start), lte(shiftOverrides.date, end)))
      : [],
    holidayMap(db, roomId, start, end),
  ])
  const byKey = new Map(overrides.map((o) => [key(o.employeeId, o.date), o]))
  const people_ = new Map(people.map((p) => [p.id, { ...p, days: parseWorkdays(p.workdays) }]))
  return (employeeId: string, date: string): DayPlan => {
    const p = people_.get(employeeId)
    if (!p || date < p.hiredDate) return { kind: 'off' }
    return resolveDay({
      date,
      employee: { defaultShift: p.defaultShift, workdays: p.days },
      override: byKey.get(key(employeeId, date)) ?? null,
      holidayName: off.get(date) ?? null,
    })
  }
}

export type DayCell = { date: string; plan: DayPlan; record: Attendance | null; leave: LeaveType | null; result: DayResult }

/** Matriks karyawan × tanggal: jadwal, absen, cuti, dan status akhirnya. */
export async function loadDays(db: Conn, room: Room, people: Employee[], start: string, end: string, now: number) {
  const ids = people.map((p) => p.id)
  const [plan, records, leaves] = await Promise.all([
    loadPlanner(db, room.id, people, start, end),
    ids.length
      ? db.select().from(attendance).where(and(eq(attendance.roomId, room.id), inArray(attendance.employeeId, ids), gte(attendance.workDate, start), lte(attendance.workDate, end)))
      : [],
    ids.length
      ? db.select().from(requests).where(and(eq(requests.roomId, room.id), eq(requests.kind, 'cuti'), eq(requests.status, 'approved'), inArray(requests.employeeId, ids), lte(requests.startDate, end), gte(requests.endDate, start)))
      : [],
  ])
  const recordBy = new Map(records.map((r) => [key(r.employeeId, r.workDate), r]))
  return (employeeId: string, date: string): DayCell => {
    const record = recordBy.get(key(employeeId, date)) ?? null
    const scheduled = plan(employeeId, date)
    // Riwayat memakai shift saat absen, bukan jadwal yang mungkin berubah sesudahnya.
    const effective: DayPlan = record?.checkIn ? { kind: 'work', shift: record.shift, onHoliday: scheduled.kind === 'holiday' } : scheduled
    const leave = leaves.find((l) => l.employeeId === employeeId && l.startDate <= date && l.endDate >= date)?.leaveType ?? null
    const toleranceMin = record?.toleranceMin ?? room.toleranceMin
    return { date, plan: effective, record, leave, result: dayStatus({ date, plan: effective, record, leave, now, toleranceMin }) }
  }
}
