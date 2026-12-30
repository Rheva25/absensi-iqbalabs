import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { activeWorkDate, checkEvent, checkOfflineTime, EVENT_LABEL, type EventType } from '@/domain/attendance'
import { distanceMeters } from '@/domain/geo'
import { addDays, isDate, shortDate, timeOf, wibDate } from '@/domain/time'
import { transact } from '../db'
import { ForbiddenError, UserError } from '../errors'
import { getEmployee, loadDays, type Ctx, type DayCell } from '../planner'
import { attendance, attendanceEvents, type LocationMode } from '../schema'
import { audit, canSee, lockEmployee, notify, saveFile } from './common'

export const eventInput = z.object({
  id: z.uuid(),
  employeeId: z.string().max(36),
  type: z.enum(['in', 'break_start', 'break_end', 'out']),
  /** Hanya diisi oleh antrean offline: jam perangkat saat tombol ditekan. */
  offlineAt: z.number().int().positive().nullish(),
  locationMode: z.enum(['gps', 'sim_kantor', 'sim_luar', 'none']),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  reason: z.string().trim().max(300).nullish(),
  photo: z.string().max(1_400_000).nullish(),
})
export type EventInput = z.infer<typeof eventInput>

const COLUMN = { in: 'checkIn', break_start: 'breakStart', break_end: 'breakEnd', out: 'checkOut' } as const satisfies Record<EventType, string>

export async function currentDay(ctx: Ctx): Promise<DayCell> {
  const today = wibDate(ctx.now)
  const yesterday = addDays(today, -1)
  const cell = await loadDays(ctx.db, ctx.room, [ctx.me], yesterday, today, ctx.now)
  return cell(ctx.me.id, activeWorkDate({ now: ctx.now, yesterday: cell(ctx.me.id, yesterday) }))
}

function locate(ctx: Ctx, mode: LocationMode, lat?: number | null, lng?: number | null) {
  const office = { lat: ctx.room.officeLat, lng: ctx.room.officeLng }
  const point =
    mode === 'sim_kantor' ? office
    : mode === 'sim_luar' ? { lat: office.lat + 0.0165, lng: office.lng + 0.004 }
    : mode === 'gps' && lat != null && lng != null ? { lat, lng }
    : null
  const distanceM = point ? distanceMeters(office, point) : null
  return { lat: point?.lat ?? null, lng: point?.lng ?? null, distanceM, outside: distanceM === null || distanceM > ctx.room.radiusM }
}

export async function recordEvent(ctx: Ctx, input: EventInput): Promise<{ workDate: string; at: number; duplicate: boolean }> {
  if (input.employeeId !== ctx.me.id) throw new ForbiddenError('Absen ini milik peran lain.')
  const offline = input.offlineAt != null
  const at = input.offlineAt ?? ctx.now

  return transact(ctx.db, async (tx) => {
    await lockEmployee(tx, ctx.room.id, ctx.me.id)
    const [same] = await tx.select().from(attendanceEvents).where(and(eq(attendanceEvents.roomId, ctx.room.id), eq(attendanceEvents.id, input.id)))
    if (same) return { workDate: same.workDate, at: same.at, duplicate: true }

    if (offline) {
      const time = checkOfflineTime(at, ctx.now)
      if (!time.ok) throw new UserError(time.message)
    }
    const today = wibDate(at)
    const cell = await loadDays(tx, ctx.room, [ctx.me], addDays(today, -1), today, at)
    const workDate = activeWorkDate({ now: at, yesterday: cell(ctx.me.id, addDays(today, -1)) })
    const { plan, record, leave } = cell(ctx.me.id, workDate)
    const check = checkEvent({ type: input.type, at, date: workDate, plan, record, leave })
    if (!check.ok) throw new UserError(check.message)
    if (plan.kind !== 'work') throw new UserError('Anda tidak punya jadwal kerja hari ini.')

    const isGate = input.type === 'in' || input.type === 'out'
    const place = isGate ? locate(ctx, input.locationMode, input.lat, input.lng) : { lat: null, lng: null, distanceM: null, outside: false }
    if (place.outside && !input.reason) throw new UserError('Anda berada di luar area kantor. Isi alasannya terlebih dahulu.', 'alasan')
    const photoId = isGate && input.photo ? await saveFile(tx, ctx, Buffer.from(input.photo, 'base64'), false) : null

    await tx.insert(attendanceEvents).values({
      roomId: ctx.room.id, id: input.id, employeeId: ctx.me.id, workDate, type: input.type, at, receivedAt: ctx.now, offline,
      locationMode: isGate ? input.locationMode : 'none', ...place, reason: input.reason || null, photoId,
    })
    const flags = {
      outside: !!record?.outside || place.outside,
      offline: !!record?.offline || offline,
      noPhoto: !!record?.noPhoto || (isGate && !photoId),
      reason: input.reason || record?.reason || null,
      review: place.outside || offline ? ('pending' as const) : (record?.review ?? 'none'),
    }
    const changes = { [COLUMN[input.type]]: at, ...flags }
    await tx.insert(attendance)
      .values({ roomId: ctx.room.id, employeeId: ctx.me.id, workDate, shift: plan.shift, toleranceMin: ctx.room.toleranceMin, ...changes })
      .onDuplicateKeyUpdate({ set: changes })

    const label = EVENT_LABEL[input.type]
    await audit(tx, ctx, `absen.${input.type}`, `${label} pukul ${timeOf(at)}${offline ? ' (offline)' : ''}${place.outside ? ' di luar area kantor' : ''}`, undefined, { workDate, at, offline, distanceM: place.distanceM })
    if (flags.review === 'pending' && ctx.me.managerId) {
      await notify(tx, ctx, [ctx.me.managerId], 'Absen perlu ditinjau', `${ctx.me.name}: ${label.toLowerCase()} ${place.outside ? 'di luar area kantor' : 'saat offline'}, ${shortDate(workDate)}`, '/persetujuan')
    }
    return { workDate, at, duplicate: false }
  })
}

export async function dayEvents(ctx: Ctx, employeeId: string, date: string) {
  const person = await getEmployee(ctx.db, ctx.room.id, employeeId)
  if (!person || !isDate(date) || !canSee(ctx.me, person)) return null
  const cell = (await loadDays(ctx.db, ctx.room, [person], date, date, ctx.now))(person.id, date)
  const events = await ctx.db.select().from(attendanceEvents)
    .where(and(eq(attendanceEvents.roomId, ctx.room.id), eq(attendanceEvents.employeeId, employeeId), eq(attendanceEvents.workDate, date)))
    .orderBy(asc(attendanceEvents.at))
  return { person, cell, events }
}

export async function reviewAttendance(ctx: Ctx, employeeId: string, date: string, valid: boolean, note: string): Promise<void> {
  if (!valid && !note.trim()) throw new UserError('Isi catatan bila absen dinyatakan tidak sah.', 'catatan')
  await transact(ctx.db, async (tx) => {
    const person = await lockEmployee(tx, ctx.room.id, employeeId)
    if (person.id === ctx.me.id || !canSee(ctx.me, person)) throw new ForbiddenError()
    const where = and(eq(attendance.roomId, ctx.room.id), eq(attendance.employeeId, employeeId), eq(attendance.workDate, date))
    const [row] = await tx.select().from(attendance).where(where)
    if (row?.review !== 'pending') throw new UserError('Absen ini sudah ditinjau.')
    const review = valid ? ('valid' as const) : ('invalid' as const)
    await tx.update(attendance).set({ review, reviewNote: note.trim() || null, reviewedBy: ctx.me.id }).where(where)
    await audit(tx, ctx, 'absen.tinjau', `Menyatakan absen ${person.name} tanggal ${shortDate(date)} ${valid ? 'sah' : 'tidak sah'}`, { review: row.review }, { review, note: note.trim() || null })
    await notify(tx, ctx, [employeeId], valid ? 'Absen dinyatakan sah' : 'Absen dinyatakan tidak sah', `${shortDate(date)}${note.trim() ? `: ${note.trim()}` : ''}`, `/riwayat?bulan=${date.slice(0, 7)}`)
  })
}
