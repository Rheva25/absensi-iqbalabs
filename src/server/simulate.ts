import { and, eq, lt, sql } from 'drizzle-orm'
import type { DayPlan } from '@/domain/schedule'
import { shiftWindow } from '@/domain/shifts'
import { addDays, eachDate, MINUTE, wibDate } from '@/domain/time'
import { affected, insertChunked, type Db } from './db'
import { listEmployees, loadDays, type Employee, type Room } from './planner'
import { between, rand } from './random'
import { attendance, rooms } from './schema'

type Row = typeof attendance.$inferInsert
const REFRESH = 5 * MINUTE

/** Absensi rekan kerja fiktif pada satu hari, hanya sampai waktu `now`. */
export function simulateDay(room: Pick<Room, 'id' | 'toleranceMin'>, person: Pick<Employee, 'id' | 'persona'>, date: string, plan: DayPlan, now: number): Row | null {
  if (plan.kind !== 'work') return null
  const r = (salt: string) => rand(person.id, date, salt)
  const habit = person.persona ? 0.25 : rand(person.id, 'kebiasaan')
  const { start, end } = shiftWindow(date, plan.shift)

  if (!person.persona && r('alpa') < 0.012) return null
  const late = r('telat') < 0.04 + habit * 0.12
  const checkIn = start + (late ? between(r('menit'), 11, 48) : between(r('menit'), -24, 8)) * MINUTE
  if (checkIn > now) return null

  const mid = start + between(r('istirahat'), 225, 255) * MINUTE
  const breakEnd = mid + between(r('lama'), 45, 62) * MINUTE
  const forgot = !person.persona && r('lupa') < 0.012
  const out = r('pulang') < 0.03 ? end - between(r('awal'), 15, 70) * MINUTE : end + between(r('akhir'), 0, 35) * MINUTE
  const outside = !person.persona && r('luar') < 0.02
  const offline = !person.persona && !outside && r('offline') < 0.015
  const old = date < addDays(wibDate(now), -2)
  return {
    roomId: room.id, employeeId: person.id, workDate: date, shift: plan.shift, toleranceMin: room.toleranceMin,
    checkIn,
    breakStart: mid <= now ? mid : null,
    breakEnd: breakEnd <= now ? breakEnd : null,
    checkOut: !forgot && out <= now ? out : null,
    outside, offline,
    reason: outside ? 'Kunjungan ke lokasi pelanggan' : null,
    review: outside || offline ? (old ? 'valid' : 'pending') : 'none',
    simulated: true,
  }
}

/** Melanjutkan absensi rekan kerja mengikuti waktu nyata. Aman dipanggil berkali-kali. */
export async function syncSimulation(db: Db, room: Room, now: number): Promise<void> {
  if (now - room.simulatedAt < REFRESH) return
  // Hanya satu permintaan yang memenangkan giliran memperbarui.
  const claim = await db.update(rooms).set({ simulatedAt: now }).where(and(eq(rooms.id, room.id), lt(rooms.simulatedAt, now - REFRESH + 1)))
  if (!affected(claim)) return
  const start = addDays(wibDate(room.simulatedAt), -1)
  const end = wibDate(now)
  const people = (await listEmployees(db, room.id)).filter((p) => !p.persona)
  const cell = await loadDays(db, room, people, start, end, now)
  const rows = people.flatMap((p) => eachDate(start, end).flatMap((date) => {
    const c = cell(p.id, date)
    const row = c.leave || p.hiredDate >= room.seededDate ? null : simulateDay(room, p, date, c.plan, now)
    return row ? [row] : []
  }))
  const keep = (col: string) => sql.raw(`IF(simulated = 1 AND corrected = 0, COALESCE(${col}, VALUES(${col})), ${col})`)
  await insertChunked(rows, (chunk) =>
    db.insert(attendance).values(chunk).onDuplicateKeyUpdate({
      set: { breakStart: keep('break_start'), breakEnd: keep('break_end'), checkOut: keep('check_out') },
    }))
}
