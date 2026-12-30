import { and, desc, eq, inArray, lt } from 'drizzle-orm'
import { workedMinutes, type DayStatus } from '@/domain/attendance'
import { addDays, addMonths, eachDate, isMonth, MINUTE, monthEnd, monthStart, wibDate } from '@/domain/time'
import { listEmployees, loadDays, type Ctx, type DayCell, type Employee } from '../planner'
import { attendance, auditLogs, notifications, requests } from '../schema'
import { canSee } from './common'

/** Orang yang dipantau pengguna ini. Atasan tidak ikut menghitung dirinya sendiri. */
export async function scopePeople(ctx: Ctx, department?: string | null): Promise<Employee[]> {
  const all = await listEmployees(ctx.db, ctx.room.id)
  return all.filter((p) => canSee(ctx.me, p) && (ctx.me.role === 'hr' || p.id !== ctx.me.id) && (!department || p.department === department))
}

export type TeamRow = { person: Employee; cell: DayCell }
export const PRESENT: DayStatus[] = ['hadir', 'terlambat', 'pulang_cepat', 'tidak_lengkap']

export async function dashboard(ctx: Ctx, department?: string | null) {
  const today = wibDate(ctx.now)
  const start = addDays(today, -29)
  const people = await scopePeople(ctx, department)
  const cell = await loadDays(ctx.db, ctx.room, people, start, today, ctx.now)
  const rows: TeamRow[] = people.map((person) => ({ person, cell: cell(person.id, today) }))
  const trend = eachDate(start, today).map((date) => {
    let onTime = 0, late = 0, absent = 0
    for (const p of people) {
      const { status } = cell(p.id, date).result
      if (status === 'terlambat') late++
      else if (status === 'alpa') absent++
      else if (PRESENT.includes(status)) onTime++
    }
    return { date, onTime, late, absent }
  })
  return { today, rows, trend }
}

/** Absen di luar area atau offline yang belum ditinjau. */
export async function pendingReviews(ctx: Ctx) {
  const people = (await scopePeople(ctx)).filter((p) => p.id !== ctx.me.id)
  if (!people.length) return []
  const rows = await ctx.db.select().from(attendance)
    .where(and(eq(attendance.roomId, ctx.room.id), eq(attendance.review, 'pending'), inArray(attendance.employeeId, people.map((p) => p.id))))
    .orderBy(desc(attendance.workDate))
  return rows.map((row) => ({ row, person: people.find((p) => p.id === row.employeeId)! }))
}

export type RecapRow = {
  person: Employee; workdays: number; present: number; late: number; lateMin: number; early: number; incomplete: number
  leave: number; sick: number; permit: number; absent: number; workedMin: number; overtimeMin: number
}

export async function monthRecap(ctx: Ctx, month: string, department?: string | null): Promise<RecapRow[]> {
  const today = wibDate(ctx.now)
  const start = monthStart(month)
  const end = monthEnd(month) < today ? monthEnd(month) : today
  const people = await scopePeople(ctx, department)
  if (!people.length || start > today) return []
  const cell = await loadDays(ctx.db, ctx.room, people, start, end, ctx.now)
  const overtime = await ctx.db.select().from(requests).where(and(
    eq(requests.roomId, ctx.room.id), eq(requests.kind, 'lembur'), eq(requests.status, 'approved'), inArray(requests.employeeId, people.map((p) => p.id))))
  return people.map((person) => {
    const r: RecapRow = { person, workdays: 0, present: 0, late: 0, lateMin: 0, early: 0, incomplete: 0, leave: 0, sick: 0, permit: 0, absent: 0, workedMin: 0, overtimeMin: 0 }
    for (const date of eachDate(start, end)) {
      const { result, record } = cell(person.id, date)
      const s = result.status
      if (s === 'libur' || s === 'off' || s === 'belum') continue
      r.workdays++
      if (PRESENT.includes(s)) r.present++
      if (result.lateMin) { r.late++; r.lateMin += result.lateMin }
      if (result.earlyMin) r.early++
      if (s === 'tidak_lengkap') r.incomplete++
      if (s === 'cuti') r.leave++
      if (s === 'sakit') r.sick++
      if (s === 'izin') r.permit++
      if (s === 'alpa') r.absent++
      if (record) r.workedMin += workedMinutes(record)
    }
    r.overtimeMin = overtime.filter((o) => o.employeeId === person.id && o.startDate >= start && o.startDate <= end)
      .reduce((sum, o) => sum + Math.round((o.endAt! - o.startAt!) / MINUTE), 0)
    return r
  })
}

/** Bulan yang punya data: tiga bulan terakhir hingga bulan ini. */
export function availableMonths(now: number): string[] {
  const current = wibDate(now).slice(0, 7)
  const first = wibDate(now - 90 * 86_400_000).slice(0, 7)
  const out: string[] = []
  for (let m = current; m >= first; m = addMonths(m, -1)) out.push(m)
  return out
}
export const pickMonth = (value: string | undefined, now: number): string => (value && isMonth(value) ? value : wibDate(now).slice(0, 7))

export async function listNotifications(ctx: Ctx, limit = 50) {
  return ctx.db.select().from(notifications).where(and(eq(notifications.roomId, ctx.room.id), eq(notifications.employeeId, ctx.me.id))).orderBy(desc(notifications.createdAt)).limit(limit)
}
export async function markNotificationsRead(ctx: Ctx): Promise<void> {
  await ctx.db.update(notifications).set({ isRead: 1 }).where(and(eq(notifications.roomId, ctx.room.id), eq(notifications.employeeId, ctx.me.id), eq(notifications.isRead, 0)))
}

export async function listAudit(ctx: Ctx, before?: number, limit = 50) {
  if (ctx.me.role !== 'hr') return []
  return ctx.db.select().from(auditLogs).where(and(eq(auditLogs.roomId, ctx.room.id), before ? lt(auditLogs.id, before) : undefined)).orderBy(desc(auditLogs.id)).limit(limit)
}

/** Sel hari untuk sekumpulan catatan yang tanggalnya berbeda-beda. */
export async function eachDay(ctx: Ctx, items: { row: { workDate: string }; person: Employee }[]): Promise<DayCell[]> {
  if (!items.length) return []
  const dates = items.map((i) => i.row.workDate).sort()
  const people = [...new Map(items.map((i) => [i.person.id, i.person])).values()]
  const cell = await loadDays(ctx.db, ctx.room, people, dates[0]!, dates.at(-1)!, ctx.now)
  return items.map((i) => cell(i.person.id, i.row.workDate))
}
