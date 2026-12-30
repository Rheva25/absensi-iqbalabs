import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { atWib, wibDate } from '@/domain/time'
import { getDb, runMigrations } from '@/server/db'
import { getEmployee, type Ctx } from '@/server/planner'
import { createRoom } from '@/server/room'
import * as s from '@/server/schema'
import type { EventInput } from '@/server/services/attendance'

export const db = () => getDb()
let ready: Promise<void> | null = null
export const setup = () => (ready ??= runMigrations())

/** Rabu, 10.00 WIB: hari kerja biasa. */
export const NOW = atWib('2026-11-18', 10 * 60)

export async function makeRoom(now = NOW) {
  const room = await createRoom(db(), randomUUID().replaceAll('-', '').repeat(2), now)
  const as = async (id: string, at = now): Promise<Ctx> => {
    const [fresh] = await db().select().from(s.rooms).where(eq(s.rooms.id, room.id))
    return { db: db(), room: fresh!, me: (await getEmployee(db(), room.id, id))!, now: at }
  }
  return { room, as, today: wibDate(now) }
}

export const event = (employeeId: string, p: Partial<EventInput> = {}): EventInput => ({ id: randomUUID(), employeeId, type: 'in', locationMode: 'sim_kantor', ...p })
export const recordOf = async (roomId: string, employeeId: string, date: string) =>
  (await db().select().from(s.attendance).where(and(eq(s.attendance.roomId, roomId), eq(s.attendance.employeeId, employeeId), eq(s.attendance.workDate, date))))[0]
export const requestOf = async (roomId: string, id: string) =>
  (await db().select().from(s.requests).where(and(eq(s.requests.roomId, roomId), eq(s.requests.id, id))))[0]!
