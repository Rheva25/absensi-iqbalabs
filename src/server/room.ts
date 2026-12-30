import { randomBytes } from 'node:crypto'
import { and, count, eq, gt, gte, lt } from 'drizzle-orm'
import { DAY, HOUR, wibDate } from '@/domain/time'
import { transact, affected, type Db } from './db'
import { UserError } from './errors'
import type { Room } from './planner'
import * as s from './schema'
import { insertSeed } from './seed'
import { OFFICE } from './seed-data'

export const ROOM_TTL = DAY
export const MAX_ROOMS = 300
export const MAX_ROOMS_PER_IP = 10

export const isExpired = (room: Pick<Room, 'lastActiveAt'>, now: number): boolean => now - room.lastActiveAt >= ROOM_TTL

export async function deleteExpiredRooms(db: Db, now: number): Promise<number> {
  return affected(await db.delete(s.rooms).where(lt(s.rooms.lastActiveAt, now - ROOM_TTL + 1)))
}

const freshRoom = (id: string, ipHash: string, now: number): Room => ({
  id, ipHash, createdAt: now, lastActiveAt: now, simulatedAt: now, seededDate: wibDate(now), ...OFFICE,
})

export async function createRoom(db: Db, ipHash: string, now: number): Promise<Room> {
  await deleteExpiredRooms(db, now)
  const [active] = await db.select({ n: count() }).from(s.rooms).where(gt(s.rooms.lastActiveAt, now - ROOM_TTL))
  if (active!.n >= MAX_ROOMS) throw new UserError('Demo sedang penuh. Coba lagi beberapa saat lagi.')
  const [mine] = await db.select({ n: count() }).from(s.rooms).where(and(eq(s.rooms.ipHash, ipHash), gte(s.rooms.createdAt, now - HOUR)))
  if (mine!.n >= MAX_ROOMS_PER_IP) throw new UserError('Terlalu banyak ruang demo dibuat dari jaringan Anda. Coba lagi dalam satu jam.')

  const room = freshRoom(randomBytes(12).toString('base64url'), ipHash, now)
  await transact(db, async (tx) => {
    await tx.insert(s.rooms).values(room)
    await insertSeed(tx, room, now)
  })
  return room
}

/** Mengembalikan isi ruang ke kondisi awal tanpa mengeluarkan pengunjung. */
export async function resetRoom(db: Db, current: Room, now: number): Promise<void> {
  const room = { ...freshRoom(current.id, current.ipHash, now), createdAt: current.createdAt }
  await transact(db, async (tx) => {
    await tx.select().from(s.rooms).where(eq(s.rooms.id, room.id)).for('update')
    for (const table of [s.employees, s.holidays, s.shiftOverrides, s.attendance, s.attendanceEvents, s.files, s.requests, s.leaveDays, s.notifications, s.auditLogs]) {
      await tx.delete(table).where(eq(table.roomId, room.id))
    }
    await tx.update(s.rooms).set(room).where(eq(s.rooms.id, room.id))
    await insertSeed(tx, room, now)
  })
}
