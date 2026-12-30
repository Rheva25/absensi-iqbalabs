import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { checkEvent } from '@/domain/attendance'
import { addDays, atWib, DAY, MINUTE, wibDate } from '@/domain/time'
import { listEmployees, loadDays } from '@/server/planner'
import { deleteExpiredRooms, isExpired, resetRoom } from '@/server/room'
import * as s from '@/server/schema'
import { currentDay, recordEvent } from '@/server/services/attendance'
import { leaveBalance } from '@/server/services/requests'
import { syncSimulation } from '@/server/simulate'
import { db, event, makeRoom, NOW, recordOf, setup } from './helpers'

beforeAll(setup)

describe('ruang demo', () => {
  it.each([
    ['2026-11-18', 2 * 60], ['2026-11-18', 6 * 60 + 9], ['2026-11-18', 6 * 60 + 10], ['2026-11-18', 13 * 60], ['2026-11-21', 19 * 60],
    ['2026-11-22', 23 * 60 + 59], ['2027-01-01', 9 * 60], ['2027-03-10', 0],
  ])('karyawan demo bisa absen masuk pada %s menit %i', async (date, minutes) => {
    const now = atWib(date, minutes)
    const { as } = await makeRoom(now)
    const ctx = await as('k01')
    const day = await currentDay(ctx)
    expect(day.date).toBe(date)
    expect(checkEvent({ type: 'in', at: now, date: day.date, plan: day.plan, record: day.record, leave: day.leave })).toEqual({ ok: true })
    await expect(recordEvent(ctx, event('k01'))).resolves.toMatchObject({ workDate: date })
  })

  it('pengunjung yang datang malam tidak melihat peran demo berstatus Alpa', async () => {
    const now = atWib('2026-11-18', 21 * 60)
    const { room } = await makeRoom(now)
    const people = (await listEmployees(db(), room.id)).filter((p) => p.persona)
    const cell = await loadDays(db(), room, people, '2026-11-18', '2026-11-18', now)
    expect(people.map((p) => cell(p.id, '2026-11-18').result.status)).not.toContain('alpa')
  })

  it('data contoh masuk akal: 24 karyawan, 90 hari riwayat, tidak ada waktu di masa depan', async () => {
    const { room, today } = await makeRoom()
    const people = await listEmployees(db(), room.id)
    expect(people).toHaveLength(24)
    const rows = await db().select().from(s.attendance).where(eq(s.attendance.roomId, room.id))
    expect(rows.length).toBeGreaterThan(1200)
    expect(rows.every((r) => [r.checkIn, r.breakStart, r.breakEnd, r.checkOut].every((t) => t === null || t <= NOW))).toBe(true)
    const cell = await loadDays(db(), room, people, addDays(today, -60), addDays(today, -1), NOW)
    const all = people.flatMap((p) => Array.from({ length: 60 }, (_, i) => cell(p.id, addDays(today, -1 - i)).result.status))
    const share = (st: string) => all.filter((x) => x === st).length / all.filter((x) => !['libur', 'off'].includes(x)).length
    expect(share('hadir')).toBeGreaterThan(0.7)
    expect(share('alpa')).toBeLessThan(0.04)
    expect((await leaveBalance(db(), people.find((p) => p.id === 'k01')!, 2026))).toEqual({ quota: 12, used: 3, reserved: 0, remaining: 9 })
  })

  it('ruang yang 24 jam tidak aktif tidak bisa dipakai lalu dihapus beserta isinya', async () => {
    const { room } = await makeRoom()
    expect(isExpired(room, NOW + DAY - 1)).toBe(false)
    expect(isExpired(room, NOW + DAY)).toBe(true)
    await db().update(s.rooms).set({ lastActiveAt: 1000 }).where(eq(s.rooms.id, room.id))
    expect(await deleteExpiredRooms(db(), 1000 + DAY)).toBeGreaterThanOrEqual(1)
    for (const t of [s.employees, s.attendance, s.requests, s.leaveDays, s.shiftOverrides, s.holidays, s.notifications, s.auditLogs]) {
      expect(await db().select().from(t).where(eq(t.roomId, room.id))).toHaveLength(0)
    }
  })

  it('beberapa pengunjung bisa membuat ruang pada saat bersamaan', async () => {
    const rooms = await Promise.all(Array.from({ length: 8 }, () => makeRoom()))
    expect(new Set(rooms.map((r) => r.room.id)).size).toBe(8)
  })

  it('atur ulang mengembalikan kondisi awal', async () => {
    const { room, as, today } = await makeRoom()
    await recordEvent(await as('k01'), event('k01'))
    await resetRoom(db(), room, NOW)
    expect(await recordOf(room.id, 'k01', today)).toBeUndefined()
    expect(await listEmployees(db(), room.id)).toHaveLength(24)
  })

  it('rekan kerja terus absen mengikuti waktu, catatan pengunjung tidak disentuh', async () => {
    const { room, as } = await makeRoom()
    const later = NOW + DAY + 8 * 60 * MINUTE
    await syncSimulation(db(), room, later)
    await syncSimulation(db(), (await as('k01')).room, later + MINUTE)
    const people = await listEmployees(db(), room.id)
    const cell = await loadDays(db(), room, people, wibDate(NOW), wibDate(later), later)
    expect(['hadir', 'terlambat', 'pulang_cepat']).toContain(cell('k14', wibDate(NOW)).result.status)
    expect(cell('k14', wibDate(NOW)).record!.checkOut).not.toBeNull()
    expect(cell('k01', wibDate(NOW)).record).toBeNull()
  })
})
