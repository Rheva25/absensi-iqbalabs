import { randomBytes } from 'node:crypto'
import { and, between, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { DEPARTMENTS, departmentName } from '@/domain/departments'
import { HOLIDAY_KIND_LABEL } from '@/domain/holidays'
import { SHIFTS } from '@/domain/shifts'
import { addDays, dateRange, eachDate, isDate, mediumDate, startOfWeek, wibDate } from '@/domain/time'
import { transact } from '../db'
import { UserError } from '../errors'
import { getEmployee, holidayMap, listEmployees, loadPlanner, type Ctx, type Employee } from '../planner'
import { employees, holidays, rooms, shiftOverrides } from '../schema'
import { audit, lockEmployee, requireHr } from './common'
import { resyncLeaveDays } from './requests'

const HISTORY = 90

export const holidayInput = z.object({
  original: z.string().nullish(), date: z.string(), name: z.string().trim().min(1, 'Isi nama hari libur.').max(120), kind: z.enum(['nasional', 'cuti_bersama', 'perusahaan']),
})

export async function saveHoliday(ctx: Ctx, input: z.infer<typeof holidayInput>): Promise<{ adjusted: number }> {
  requireHr(ctx)
  const { original, date, name, kind } = input
  if (!isDate(date)) throw new UserError('Pilih tanggal libur.', 'date')
  if (date < '2026-01-01' || date > '2027-12-31') throw new UserError('Kalender libur tersedia untuk 2026 dan 2027.', 'date')
  return transact(ctx.db, async (tx) => {
    const at = (d: string) => and(eq(holidays.roomId, ctx.room.id), eq(holidays.date, d))
    const [before] = original ? await tx.select().from(holidays).where(at(original)) : []
    if (original && !before) throw new UserError('Hari libur ini sudah tidak ada.')
    if (date !== original) {
      const [clash] = await tx.select().from(holidays).where(at(date))
      if (clash) throw new UserError(`${mediumDate(date)} sudah tercatat sebagai ${clash.name}.`, 'date')
    }
    if (original) await tx.delete(holidays).where(at(original))
    await tx.insert(holidays).values({ roomId: ctx.room.id, date, name, kind })
    await audit(tx, ctx, original ? 'libur.ubah' : 'libur.tambah', `${original ? 'Mengubah' : 'Menambah'} ${HOLIDAY_KIND_LABEL[kind].toLowerCase()} ${name}, ${mediumDate(date)}`, before && { date: before.date, name: before.name, kind: before.kind }, { date, name, kind })
    let adjusted = await resyncLeaveDays(tx, ctx, date, date)
    if (original && original !== date) adjusted += await resyncLeaveDays(tx, ctx, original, original)
    return { adjusted }
  })
}

export async function deleteHoliday(ctx: Ctx, date: string): Promise<{ adjusted: number }> {
  requireHr(ctx)
  return transact(ctx.db, async (tx) => {
    const where = and(eq(holidays.roomId, ctx.room.id), eq(holidays.date, date))
    const [before] = await tx.select().from(holidays).where(where)
    if (!before) throw new UserError('Hari libur ini sudah tidak ada.')
    await tx.delete(holidays).where(where)
    await audit(tx, ctx, 'libur.hapus', `Menghapus hari libur ${before.name}, ${mediumDate(date)}`, { date, name: before.name, kind: before.kind })
    return { adjusted: await resyncLeaveDays(tx, ctx, date, date) }
  })
}

const shiftValue = z.enum(['reguler', 'pagi', 'siang', 'malam', 'off'])
export type ShiftValue = z.infer<typeof shiftValue>
export const shiftInput = z.object({ employeeId: z.string().max(36), date: z.string(), shift: shiftValue })

export async function setShift(ctx: Ctx, input: z.infer<typeof shiftInput>): Promise<{ adjusted: number }> {
  requireHr(ctx)
  const { employeeId, date, shift } = input
  if (!isDate(date)) throw new UserError('Tanggal tidak dikenal.')
  if (date < wibDate(ctx.now)) throw new UserError('Jadwal yang sudah lewat tidak bisa diubah.')
  return transact(ctx.db, async (tx) => {
    const person = await lockEmployee(tx, ctx.room.id, employeeId)
    const before = (await loadPlanner(tx, ctx.room.id, [person], date, date))(employeeId, date)
    // Menjadwalkan orang pada hari yang sudah libur berarti piket.
    const onHoliday = shift !== 'off' && (await holidayMap(tx, ctx.room.id, date, date)).has(date)
    await tx.insert(shiftOverrides).values({ roomId: ctx.room.id, employeeId, date, shift, onHoliday }).onDuplicateKeyUpdate({ set: { shift, onHoliday } })
    const label = shift === 'off' ? 'libur' : `shift ${SHIFTS[shift].name}${onHoliday ? ' (piket libur)' : ''}`
    await audit(tx, ctx, 'jadwal.ubah', `Menjadwalkan ${person.name} ${label}, ${mediumDate(date)}`, { jadwal: before.kind === 'work' ? before.shift : before.kind }, { jadwal: shift })
    return { adjusted: await resyncLeaveDays(tx, ctx, date, date, employeeId) }
  })
}

/** Menyalin jadwal minggu sebelumnya. Hari yang sudah lewat dan hari libur tidak disentuh. */
export async function copyPreviousWeek(ctx: Ctx, week: string, department: string): Promise<{ changed: number }> {
  requireHr(ctx)
  if (!isDate(week) || startOfWeek(week) !== week || !(department in DEPARTMENTS)) throw new UserError('Minggu atau departemen tidak dikenal.')
  const today = wibDate(ctx.now)
  const targets = eachDate(week, addDays(week, 6)).filter((d) => d >= today)
  if (!targets.length) throw new UserError('Minggu ini sudah lewat.')
  return transact(ctx.db, async (tx) => {
    const people = (await listEmployees(tx, ctx.room.id)).filter((p) => p.department === department)
    const plan = await loadPlanner(tx, ctx.room.id, people, addDays(week, -7), addDays(week, 6))
    const rows = people.flatMap((p) => targets.flatMap((date) => {
      const from = plan(p.id, addDays(date, -7)), now = plan(p.id, date)
      if (from.kind === 'holiday' || now.kind === 'holiday' || (now.kind === 'work' && now.onHoliday)) return []
      const shift = from.kind === 'work' ? from.shift : ('off' as const)
      return shift === (now.kind === 'work' ? now.shift : 'off') ? [] : [{ roomId: ctx.room.id, employeeId: p.id, date, shift, onHoliday: false }]
    }))
    if (rows.length) {
      await tx.insert(shiftOverrides).values(rows).onDuplicateKeyUpdate({ set: { shift: sql`VALUES(shift)`, onHoliday: sql`VALUES(on_holiday)` } })
      await audit(tx, ctx, 'jadwal.salin', `Menyalin jadwal minggu lalu untuk ${departmentName(department)}, ${dateRange(targets[0]!, targets.at(-1)!)}`, undefined, { perubahan: rows.length })
      await resyncLeaveDays(tx, ctx, targets[0]!, targets.at(-1)!)
    }
    return { changed: rows.length }
  })
}

export const employeeInput = z.object({
  id: z.string().max(36).nullish(),
  name: z.string().trim().min(2, 'Isi nama karyawan.').max(80),
  position: z.string().trim().min(2, 'Isi jabatan.').max(80),
  department: z.enum(Object.keys(DEPARTMENTS) as [keyof typeof DEPARTMENTS, ...(keyof typeof DEPARTMENTS)[]]),
  managerId: z.string().max(36).nullish(),
  defaultShift: z.enum(['reguler', 'pagi', 'siang', 'malam']),
  workdays: z.array(z.number().int().min(0).max(6)).min(1, 'Pilih minimal satu hari kerja.').max(7),
  annualQuota: z.number().int().min(0, 'Jatah cuti minimal 0.').max(60, 'Jatah cuti maksimal 60 hari.'),
})

export async function saveEmployee(ctx: Ctx, input: z.infer<typeof employeeInput>): Promise<void> {
  requireHr(ctx)
  const today = wibDate(ctx.now)
  await transact(ctx.db, async (tx) => {
    const manager = input.managerId ? await getEmployee(tx, ctx.room.id, input.managerId) : null
    if (input.managerId && manager?.role !== 'atasan') throw new UserError('Atasan tidak dikenal.', 'managerId')
    const workdays = [...new Set(input.workdays)].sort().join(',')
    const fields = {
      name: input.name, position: input.position, department: input.department,
      defaultShift: input.defaultShift, workdays, annualQuota: input.annualQuota,
    }
    if (!input.id) {
      if (!manager) throw new UserError('Pilih atasan langsung.', 'managerId')
      const people = await listEmployees(tx, ctx.room.id)
      if (people.length >= 60) throw new UserError('Ruang demo dibatasi 60 karyawan.')
      const id = `b-${randomBytes(6).toString('hex')}`
      await tx.insert(employees).values({ ...fields, roomId: ctx.room.id, id, role: 'karyawan', managerId: manager.id, hiredDate: today })
      await audit(tx, ctx, 'karyawan.tambah', `Menambah karyawan ${input.name}`, undefined, fields)
      return
    }
    const before = await lockEmployee(tx, ctx.room.id, input.id)
    if (before.role === 'karyawan' && !manager) throw new UserError('Pilih atasan langsung.', 'managerId')
    const managerId = before.role === 'karyawan' ? manager!.id : null
    if (before.workdays !== workdays || before.defaultShift !== input.defaultShift) await freezeSchedule(tx, ctx, before, today)
    await tx.update(employees).set({ ...fields, managerId }).where(and(eq(employees.roomId, ctx.room.id), eq(employees.id, before.id)))
    const old = Object.fromEntries(Object.keys(fields).map((k) => [k, before[k as keyof typeof fields]]))
    await audit(tx, ctx, 'karyawan.ubah', `Mengubah data ${input.name}`, { ...old, managerId: before.managerId }, { ...fields, managerId })
    await resyncLeaveDays(tx, ctx, addDays(today, 1), addDays(today, 400), before.id)
  })
}

/** Jadwal bawaan baru berlaku mulai besok. Jadwal lama ditulis per tanggal agar riwayat tidak berubah. */
async function freezeSchedule(tx: Parameters<Parameters<Ctx['db']['transaction']>[0]>[0], ctx: Ctx, person: Employee, today: string): Promise<void> {
  const start = addDays(today, -HISTORY)
  const existing = new Set((await tx.select({ date: shiftOverrides.date }).from(shiftOverrides)
    .where(and(eq(shiftOverrides.roomId, ctx.room.id), eq(shiftOverrides.employeeId, person.id), between(shiftOverrides.date, start, today)))).map((o) => o.date))
  const plan = await loadPlanner(tx, ctx.room.id, [person], start, today)
  const rows = eachDate(start, today).filter((d) => !existing.has(d)).flatMap((date) => {
    const p = plan(person.id, date)
    return p.kind === 'holiday' ? [] : [{ roomId: ctx.room.id, employeeId: person.id, date, shift: p.kind === 'work' ? p.shift : ('off' as const), onHoliday: false }]
  })
  if (rows.length) await tx.insert(shiftOverrides).values(rows)
}

export const settingsInput = z.object({
  officeName: z.string().trim().min(2, 'Isi nama kantor.').max(80),
  officeLat: z.number().min(-90, 'Lintang tidak valid.').max(90, 'Lintang tidak valid.'),
  officeLng: z.number().min(-180, 'Bujur tidak valid.').max(180, 'Bujur tidak valid.'),
  radiusM: z.number().int().min(20, 'Radius minimal 20 meter.').max(5000, 'Radius maksimal 5.000 meter.'),
  toleranceMin: z.number().int().min(0, 'Toleransi minimal 0 menit.').max(60, 'Toleransi maksimal 60 menit.'),
  defaultQuota: z.number().int().min(0).max(60, 'Jatah cuti maksimal 60 hari.'),
})

export async function saveSettings(ctx: Ctx, input: z.infer<typeof settingsInput>): Promise<void> {
  requireHr(ctx)
  await transact(ctx.db, async (tx) => {
    await tx.update(rooms).set(input).where(eq(rooms.id, ctx.room.id))
    const before = Object.fromEntries(Object.keys(input).map((k) => [k, ctx.room[k as keyof typeof input]]))
    await audit(tx, ctx, 'pengaturan.ubah', 'Mengubah pengaturan perusahaan', before, input)
  })
}
