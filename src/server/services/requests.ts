import { randomUUID } from 'node:crypto'
import { and, desc, eq, gte, inArray, lte, ne } from 'drizzle-orm'
import { z } from 'zod'
import { canDecide, initialStage, isPending, KIND_LABEL, nextStatus, type RequestKind } from '@/domain/approval'
import { balance, countByYear, LEAVE_TYPES, MAX_RANGE_DAYS, usesBalance, validateLeave, workdaysIn, type Balance, type LeaveType } from '@/domain/leave'
import { SHIFTS, shiftWindow } from '@/domain/shifts'
import { atWib, dateRange, daysBetween, HOUR, isDate, parseClock, shortDate, timeOf, wibDate, yearOf } from '@/domain/time'
import { transact, type Conn, type Tx } from '../db'
import { ForbiddenError, UserError } from '../errors'
import { getEmployee, listEmployees, loadDays, loadPlanner, type Ctx, type Employee } from '../planner'
import { attendance, leaveDays, requests } from '../schema'
import { audit, hrIds, lockEmployee, notify, saveFile } from './common'

export type RequestRow = typeof requests.$inferSelect
const ACTIVE = ['pending_manager', 'pending_hr', 'approved'] as const

export const requestTitle = (r: Pick<RequestRow, 'kind' | 'leaveType'>): string => (r.kind === 'cuti' ? LEAVE_TYPES[r.leaveType!] : KIND_LABEL[r.kind])

export async function leaveBalance(db: Conn, person: Employee, year: number): Promise<Balance> {
  const rows = await db.select({ date: leaveDays.date, charged: leaveDays.charged, status: requests.status }).from(leaveDays)
    .innerJoin(requests, and(eq(requests.roomId, leaveDays.roomId), eq(requests.id, leaveDays.requestId)))
    .where(and(eq(leaveDays.roomId, person.roomId), eq(leaveDays.employeeId, person.id), gte(leaveDays.date, `${year}-01-01`), lte(leaveDays.date, `${year}-12-31`)))
  return balance(person.annualQuota, rows, year)
}

export const leaveInput = z.object({
  type: z.enum(['tahunan', 'sakit', 'izin', 'melahirkan', 'tanpa_upah']),
  start: z.string(), end: z.string(), reason: z.string().trim().max(500),
})

/** Pratinjau sebelum mengirim: hari terpotong, sisa saldo, dan rekan yang juga cuti. */
export async function previewLeave(ctx: Ctx, type: LeaveType, start: string, end: string) {
  if (!isDate(start) || !isDate(end) || end < start || daysBetween(start, end) >= MAX_RANGE_DAYS) return null
  const plan = await loadPlanner(ctx.db, ctx.room.id, [ctx.me], start, end)
  const workdays = workdaysIn(start, end, (d) => plan(ctx.me.id, d))
  const years = [...new Set([yearOf(start), yearOf(end)])]
  const need = countByYear(workdays)
  const balances = usesBalance(type)
    ? await Promise.all(years.map(async (year) => ({ year, need: need[year] ?? 0, remaining: (await leaveBalance(ctx.db, ctx.me, year)).remaining })))
    : []
  return { days: workdays.length, skipped: daysBetween(start, end) + 1 - workdays.length, balances, colleagues: await colleaguesAway(ctx.db, ctx.me, start, end) }
}

async function colleaguesAway(db: Conn, person: Employee, start: string, end: string): Promise<{ name: string; range: string; pending: boolean }[]> {
  const team = (await listEmployees(db, person.roomId)).filter((p) => p.department === person.department && p.id !== person.id)
  if (!team.length) return []
  const rows = await db.select().from(requests).where(and(
    eq(requests.roomId, person.roomId), eq(requests.kind, 'cuti'), inArray(requests.employeeId, team.map((p) => p.id)),
    inArray(requests.status, [...ACTIVE]), lte(requests.startDate, end), gte(requests.endDate, start)))
  return rows.map((r) => ({ name: team.find((p) => p.id === r.employeeId)!.name, range: dateRange(r.startDate, r.endDate), pending: isPending(r.status) }))
}

async function insertRequest(tx: Tx, ctx: Ctx, row: Pick<RequestRow, 'kind' | 'startDate' | 'endDate' | 'reason'> & Partial<RequestRow>): Promise<string> {
  const id = randomUUID()
  const status = initialStage(ctx.me)
  await tx.insert(requests).values({ ...row, id, roomId: ctx.room.id, employeeId: ctx.me.id, status, createdAt: ctx.now })
  const title = requestTitle({ kind: row.kind, leaveType: row.leaveType ?? null })
  await audit(tx, ctx, 'pengajuan.kirim', `Mengajukan ${title.toLowerCase()} ${dateRange(row.startDate, row.endDate)}`, undefined, { ...row, status })
  const approvers = status === 'pending_manager' ? [ctx.me.managerId!] : await hrIds(tx, ctx.room.id)
  await notify(tx, ctx, approvers, `${title} menunggu keputusan`, `${ctx.me.name}: ${row.reason}`, '/persetujuan')
  return id
}

export async function submitLeave(ctx: Ctx, input: z.infer<typeof leaveInput>, attachment: Buffer | null): Promise<string> {
  return transact(ctx.db, async (tx) => {
    // Kunci membuat dua pengajuan bersamaan melihat saldo yang sama-sama terbaru.
    const me = await lockEmployee(tx, ctx.room.id, ctx.me.id)
    const { type, start, end, reason } = input
    const rangeOk = isDate(start) && isDate(end) && start <= end && daysBetween(start, end) < MAX_RANGE_DAYS
    const plan = rangeOk ? await loadPlanner(tx, ctx.room.id, [me], start, end) : null
    const workdays = plan ? workdaysIn(start, end, (d) => plan(me.id, d)) : []
    const active = await tx.select({ start: requests.startDate, end: requests.endDate }).from(requests)
      .where(and(eq(requests.roomId, ctx.room.id), eq(requests.employeeId, me.id), eq(requests.kind, 'cuti'), inArray(requests.status, [...ACTIVE])))
    const remainingByYear: Record<number, number> = {}
    for (const year of Object.keys(countByYear(workdays)).map(Number)) remainingByYear[year] = (await leaveBalance(tx, me, year)).remaining

    const check = validateLeave({ type, start, end, today: wibDate(ctx.now), reason, hasAttachment: !!attachment, workdays, active, remainingByYear })
    if (!check.ok) throw new UserError(check.message)
    const attachmentId = attachment ? await saveFile(tx, ctx, attachment, true) : null
    const id = await insertRequest(tx, ctx, { kind: 'cuti', startDate: start, endDate: end, leaveType: type, days: workdays.length, reason, attachmentId })
    await tx.insert(leaveDays).values(workdays.map((date) => ({ roomId: ctx.room.id, requestId: id, date, employeeId: me.id, charged: usesBalance(type) })))
    return id
  })
}

async function noDuplicate(tx: Tx, ctx: Ctx, kind: RequestKind, date: string, statuses: readonly RequestRow['status'][]): Promise<void> {
  const [same] = await tx.select({ id: requests.id }).from(requests).where(and(
    eq(requests.roomId, ctx.room.id), eq(requests.employeeId, ctx.me.id), eq(requests.kind, kind), eq(requests.startDate, date), inArray(requests.status, [...statuses])))
  if (same) throw new UserError(`Sudah ada ${KIND_LABEL[kind].toLowerCase()} untuk tanggal ini.`)
}

export const correctionInput = z.object({ date: z.string(), checkIn: z.string(), checkOut: z.string(), reason: z.string().trim().max(500) })

export async function submitCorrection(ctx: Ctx, input: z.infer<typeof correctionInput>): Promise<string> {
  const { date, reason } = input
  const from = parseClock(input.checkIn), to = parseClock(input.checkOut)
  if (!isDate(date)) throw new UserError('Pilih tanggal yang akan dikoreksi.')
  const age = daysBetween(date, wibDate(ctx.now))
  if (age < 0 || age > 30) throw new UserError('Koreksi hanya untuk 30 hari terakhir.')
  if (from === null || to === null) throw new UserError('Isi jam masuk dan jam pulang.')
  if (!reason) throw new UserError('Isi alasan koreksi.')

  return transact(ctx.db, async (tx) => {
    await lockEmployee(tx, ctx.room.id, ctx.me.id)
    const cell = (await loadDays(tx, ctx.room, [ctx.me], date, date, ctx.now))(ctx.me.id, date)
    if (cell.plan.kind !== 'work') throw new UserError('Tidak ada jadwal kerja pada tanggal ini.')
    if (cell.leave && !cell.record?.checkIn) throw new UserError('Anda tercatat cuti atau izin pada tanggal ini.')
    const startAt = atWib(date, from)
    // Shift malam: jam pulang yang lebih kecil berarti hari berikutnya.
    const endAt = atWib(date, to <= from ? to + 1440 : to)
    if (to <= from && SHIFTS[cell.plan.shift].end <= 1440) throw new UserError('Jam pulang harus setelah jam masuk.')
    if (endAt > ctx.now) throw new UserError('Jam pulang belum terjadi.')
    if (cell.record?.checkIn === startAt && cell.record.checkOut === endAt) throw new UserError('Jam yang diisi sama dengan catatan saat ini.')
    await noDuplicate(tx, ctx, 'koreksi', date, ['pending_manager', 'pending_hr'])
    return insertRequest(tx, ctx, { kind: 'koreksi', startDate: date, endDate: date, startAt, endAt, reason })
  })
}

export const overtimeInput = z.object({ date: z.string(), start: z.string(), end: z.string(), reason: z.string().trim().max(500) })

export async function submitOvertime(ctx: Ctx, input: z.infer<typeof overtimeInput>): Promise<string> {
  const { date, reason } = input
  const from = parseClock(input.start), to = parseClock(input.end)
  if (!isDate(date)) throw new UserError('Pilih tanggal lembur.')
  const ahead = daysBetween(wibDate(ctx.now), date)
  if (ahead < -7 || ahead > 30) throw new UserError('Tanggal lembur antara 7 hari lalu dan 30 hari ke depan.')
  if (from === null || to === null || from === to) throw new UserError('Isi jam mulai dan jam selesai.')
  if (!reason) throw new UserError('Isi alasan lembur.')

  return transact(ctx.db, async (tx) => {
    await lockEmployee(tx, ctx.room.id, ctx.me.id)
    const cell = (await loadDays(tx, ctx.room, [ctx.me], date, date, ctx.now))(ctx.me.id, date)
    if (cell.leave) throw new UserError('Anda tercatat cuti atau izin pada tanggal ini.')
    const startAt = atWib(date, from)
    const endAt = atWib(date, to < from ? to + 1440 : to)
    const limit = cell.plan.kind === 'work' ? 4 : 12
    if (endAt - startAt > limit * HOUR) throw new UserError(`Lembur paling lama ${limit} jam pada ${cell.plan.kind === 'work' ? 'hari kerja' : 'hari libur'}.`)
    if (cell.plan.kind === 'work') {
      const shift = shiftWindow(date, cell.plan.shift)
      if (startAt < shift.end && endAt > shift.start) throw new UserError('Jam lembur bertumpuk dengan jam shift.')
    }
    await noDuplicate(tx, ctx, 'lembur', date, ACTIVE)
    return insertRequest(tx, ctx, { kind: 'lembur', startDate: date, endDate: date, startAt, endAt, reason })
  })
}

async function lockRequest(tx: Tx, ctx: Ctx, id: string) {
  const [row] = await tx.select().from(requests).where(and(eq(requests.roomId, ctx.room.id), eq(requests.id, id))).for('update')
  if (!row) throw new UserError('Pengajuan tidak ditemukan.')
  return { row, requester: (await getEmployee(tx, ctx.room.id, row.employeeId))! }
}

export async function decideRequest(ctx: Ctx, id: string, approve: boolean, note: string): Promise<void> {
  if (!approve && !note.trim()) throw new UserError('Isi alasan penolakan.', 'catatan')
  await transact(ctx.db, async (tx) => {
    const { row, requester } = await lockRequest(tx, ctx, id)
    if (!isPending(row.status)) throw new UserError('Pengajuan ini sudah diputuskan.')
    if (!canDecide(ctx.me, requester, row.status)) throw new ForbiddenError('Anda bukan penyetuju untuk tahap ini.')
    const status = nextStatus(row.kind, row.status, approve)
    const stamp = row.status === 'pending_manager' ? { managerBy: ctx.me.id, managerAt: ctx.now } : { hrBy: ctx.me.id, hrAt: ctx.now }
    await tx.update(requests).set({ status, note: note.trim() || row.note, ...stamp }).where(and(eq(requests.roomId, ctx.room.id), eq(requests.id, id)))
    if (status === 'approved' && row.kind === 'koreksi') await applyCorrection(tx, ctx, row, requester)

    const title = requestTitle(row)
    const range = dateRange(row.startDate, row.endDate)
    await audit(tx, ctx, approve ? 'pengajuan.setujui' : 'pengajuan.tolak', `${approve ? 'Menyetujui' : 'Menolak'} ${title.toLowerCase()} ${requester.name}, ${range}`, { status: row.status }, { status, note: note.trim() || null })
    if (status === 'pending_hr') {
      await notify(tx, ctx, await hrIds(tx, ctx.room.id), `${title} menunggu keputusan`, `${requester.name}: ${row.reason}`, '/persetujuan')
      await notify(tx, ctx, [requester.id], `${title} disetujui atasan`, `${range}. Menunggu HR.`, '/pengajuan')
    } else {
      await notify(tx, ctx, [requester.id], `${title} ${approve ? 'disetujui' : 'ditolak'}`, `${range}${note.trim() ? `: ${note.trim()}` : ''}`, '/pengajuan')
    }
  })
}

async function applyCorrection(tx: Tx, ctx: Ctx, row: RequestRow, requester: Employee): Promise<void> {
  const cell = (await loadDays(tx, ctx.room, [requester], row.startDate, row.startDate, ctx.now))(requester.id, row.startDate)
  const old = cell.record
  if (!old && cell.plan.kind !== 'work') throw new UserError('Jadwal pada tanggal ini sudah berubah, jadi koreksi tidak bisa diterapkan.')
  const checkIn = row.startAt!, checkOut = row.endAt!
  const breakFits = old?.breakStart && old.breakEnd && old.breakStart >= checkIn && old.breakEnd <= checkOut
  const changes = {
    checkIn, checkOut, corrected: true,
    breakStart: breakFits ? old.breakStart : null, breakEnd: breakFits ? old.breakEnd : null,
    // Jam asli hanya disimpan sekali, agar koreksi kedua tidak menimpanya.
    origCheckIn: old?.corrected ? old.origCheckIn : (old?.checkIn ?? null),
    origCheckOut: old?.corrected ? old.origCheckOut : (old?.checkOut ?? null),
  }
  await tx.insert(attendance).values({
    roomId: ctx.room.id, employeeId: requester.id, workDate: row.startDate,
    shift: old?.shift ?? (cell.plan.kind === 'work' ? cell.plan.shift : requester.defaultShift), toleranceMin: old?.toleranceMin ?? ctx.room.toleranceMin, ...changes,
  }).onDuplicateKeyUpdate({ set: changes })
  const show = (a: number | null | undefined, b: number | null | undefined) => `${a ? timeOf(a) : '–'} / ${b ? timeOf(b) : '–'}`
  await audit(tx, ctx, 'absen.koreksi', `Mengoreksi absen ${requester.name} tanggal ${shortDate(row.startDate)}`, { jam: show(old?.checkIn, old?.checkOut) }, { jam: show(checkIn, checkOut) })
}

export function canCancel(me: Employee, row: RequestRow, today: string): boolean {
  if (row.status === 'rejected' || row.status === 'cancelled') return false
  if (row.employeeId === me.id) return row.kind === 'koreksi' ? isPending(row.status) : row.startDate > today
  // Koreksi yang sudah disetujui telah mengubah absen, jadi dibetulkan lewat koreksi baru.
  return me.role === 'hr' && !(row.kind === 'koreksi' && row.status === 'approved')
}

export async function cancelRequest(ctx: Ctx, id: string): Promise<void> {
  await transact(ctx.db, async (tx) => {
    const { row, requester } = await lockRequest(tx, ctx, id)
    if (row.status === 'rejected' || row.status === 'cancelled') throw new UserError('Pengajuan ini sudah tidak aktif.')
    if (!canCancel(ctx.me, row, wibDate(ctx.now))) {
      throw new ForbiddenError(row.employeeId === ctx.me.id ? 'Pengajuan yang sudah dimulai hanya bisa dibatalkan HR.' : undefined)
    }
    await tx.update(requests).set({ status: 'cancelled' }).where(and(eq(requests.roomId, ctx.room.id), eq(requests.id, id)))
    await audit(tx, ctx, 'pengajuan.batalkan', `Membatalkan ${requestTitle(row).toLowerCase()} ${requester.name}, ${dateRange(row.startDate, row.endDate)}`, { status: row.status }, { status: 'cancelled' })
    await notify(tx, ctx, [requester.id], `${requestTitle(row)} dibatalkan HR`, dateRange(row.startDate, row.endDate), '/pengajuan')
  })
}

export type InboxItem = { row: RequestRow; person: Employee; warnings: string[] }

/** Pengajuan yang menunggu keputusan pengguna ini, beserta hal yang perlu diperhatikan. */
export async function inbox(ctx: Ctx): Promise<InboxItem[]> {
  const people = new Map((await listEmployees(ctx.db, ctx.room.id)).map((p) => [p.id, p]))
  const rows = await ctx.db.select().from(requests)
    .where(and(eq(requests.roomId, ctx.room.id), inArray(requests.status, ['pending_manager', 'pending_hr']), ne(requests.employeeId, ctx.me.id)))
    .orderBy(requests.createdAt)
  const mine = rows.filter((r) => canDecide(ctx.me, people.get(r.employeeId)!, r.status))
  return Promise.all(mine.map(async (row) => {
    const person = people.get(row.employeeId)!
    const warnings: string[] = []
    if (row.kind === 'cuti') {
      const away = await colleaguesAway(ctx.db, person, row.startDate, row.endDate)
      if (away.length) warnings.push(`Bersamaan dengan ${away.map((a) => `${a.name}${a.pending ? ' (menunggu)' : ''}`).join(', ')}`)
    }
    return { row, person, warnings }
  }))
}

/** Menyamakan hari cuti dengan jadwal terbaru setelah libur atau shift berubah. */
export async function resyncLeaveDays(tx: Tx, ctx: Ctx, start: string, end: string, employeeId?: string): Promise<number> {
  const active = await tx.select().from(requests).where(and(
    eq(requests.roomId, ctx.room.id), eq(requests.kind, 'cuti'), inArray(requests.status, [...ACTIVE]),
    lte(requests.startDate, end), gte(requests.endDate, start), employeeId ? eq(requests.employeeId, employeeId) : undefined))
  if (!active.length) return 0
  const people = (await listEmployees(tx, ctx.room.id)).filter((p) => active.some((r) => r.employeeId === p.id))
  let touched = 0
  for (const row of active) {
    const person = people.find((p) => p.id === row.employeeId)!
    const plan = await loadPlanner(tx, ctx.room.id, [person], row.startDate, row.endDate)
    const want = new Set(workdaysIn(row.startDate, row.endDate, (d) => plan(person.id, d)).filter((d) => d >= start && d <= end))
    const have = new Set((await tx.select({ date: leaveDays.date }).from(leaveDays).where(and(
      eq(leaveDays.roomId, ctx.room.id), eq(leaveDays.requestId, row.id), gte(leaveDays.date, start), lte(leaveDays.date, end)))).map((d) => d.date))
    const removed = [...have].filter((d) => !want.has(d))
    const added = [...want].filter((d) => !have.has(d))
    if (!removed.length && !added.length) continue
    touched++
    const charged = usesBalance(row.leaveType!)
    if (removed.length) await tx.delete(leaveDays).where(and(eq(leaveDays.roomId, ctx.room.id), eq(leaveDays.requestId, row.id), inArray(leaveDays.date, removed)))
    if (added.length) await tx.insert(leaveDays).values(added.map((date) => ({ roomId: ctx.room.id, requestId: row.id, date, employeeId: person.id, charged })))
    const days = row.days - removed.length + added.length
    await tx.update(requests).set({ days }).where(and(eq(requests.roomId, ctx.room.id), eq(requests.id, row.id)))
    const range = dateRange(row.startDate, row.endDate)
    await audit(tx, ctx, 'cuti.sesuaikan', `Menyesuaikan ${requestTitle(row).toLowerCase()} ${person.name} (${range}) karena jadwal berubah`, { hari: row.days }, { hari: days })
    const diff = removed.length - added.length
    if (charged && diff) {
      await notify(tx, ctx, [person.id], diff > 0 ? `${diff} hari cuti dikembalikan` : `${-diff} hari cuti ditambahkan`, `Jadwal atau hari libur berubah pada ${range}.`, '/pengajuan')
    }
  }
  return touched
}


export async function myRequests(ctx: Ctx, limit = 50): Promise<RequestRow[]> {
  return ctx.db.select().from(requests).where(and(eq(requests.roomId, ctx.room.id), eq(requests.employeeId, ctx.me.id))).orderBy(desc(requests.createdAt)).limit(limit)
}
