import { HOLIDAYS } from '@/domain/holidays'
import { LEAVE_TYPES, usesBalance, workdaysIn, type LeaveType } from '@/domain/leave'
import { resolveDay, type DayPlan } from '@/domain/schedule'
import { shiftWindow, type ShiftCode } from '@/domain/shifts'
import { addDays, atWib, DAY, daysBetween, eachDate, HOUR, MINUTE, wibDate, wibMinutes } from '@/domain/time'
import { insertChunked, type Conn } from './db'
import type { Room } from './planner'
import { rand } from './random'
import * as s from './schema'
import { PEOPLE, PERSONAS } from './seed-data'
import { simulateDay } from './simulate'

const HISTORY_DAYS = 90
const FUTURE_DAYS = 27
const ROTATION: ShiftCode[] = ['pagi', 'siang', 'malam']

/** Shift hari pertama karyawan demo: selalu ada yang masih bisa dimasuki, pukul berapa pun pengunjung datang. */
export function personaShift(minutes: number): ShiftCode {
  if (minutes < 6 * 60 + 10) return 'pagi'
  if (minutes < 12 * 60) return 'reguler'
  if (minutes < 19 * 60) return 'siang'
  return 'malam'
}

/** Pola 2 hari libur lalu 5 hari kerja. Pergantian shift selalu didahului libur. */
function rosterShift(index: number, date: string): ShiftCode | 'off' {
  const day = daysBetween('2024-01-01', date) + index * 2
  const position = day % 7
  return position < 2 ? 'off' : ROTATION[(Math.floor(day / 7) + index) % 3]!
}

export function buildSeed(room: Room, now: number) {
  const roomId = room.id
  const today = wibDate(now)
  const from = addDays(today, -HISTORY_DAYS)
  const to = addDays(today, FUTURE_DAYS)
  const dates = eachDate(from, to)
  const holidayName = new Map(HOLIDAYS.map((h) => [h.date, h.name]))

  const employees: (typeof s.employees.$inferInsert)[] = PEOPLE.map((p) => ({
    roomId, id: p.id, name: p.name, position: p.position, department: p.department, role: p.role, managerId: p.managerId,
    defaultShift: p.shift ?? 'reguler', workdays: '1,2,3,4,5', annualQuota: p.quota ?? 12, hiredDate: p.hired, persona: !!p.persona,
  }))

  const overrides: (typeof s.shiftOverrides.$inferInsert)[] = PEOPLE.filter((p) => p.roster).flatMap((p, i) =>
    dates.map((date) => ({
      roomId, employeeId: p.id, date, shift: rosterShift(i, date),
      onHoliday: holidayName.has(date) && rand(p.id, date, 'piket') < 0.5,
    })))
  overrides.push({ roomId, employeeId: PERSONAS.karyawan, date: today, shift: personaShift(wibMinutes(now)), onHoliday: true })

  const overrideBy = new Map(overrides.map((o) => [`${o.employeeId}|${o.date}`, { shift: o.shift, onHoliday: !!o.onHoliday }]))
  const plan = (employeeId: string, date: string): DayPlan => resolveDay({
    date, employee: { defaultShift: 'reguler', workdays: [1, 2, 3, 4, 5] },
    override: overrideBy.get(`${employeeId}|${date}`) ?? null, holidayName: holidayName.get(date) ?? null,
  })

  const requests: (typeof s.requests.$inferInsert)[] = []
  const leaveDays: (typeof s.leaveDays.$inferInsert)[] = []
  const managerOf = (id: string) => PEOPLE.find((p) => p.id === id)?.managerId ?? null
  let seq = 0

  const leave = (employeeId: string, offset: number, span: number, type: LeaveType, status: 'approved' | 'rejected' | 'pending_manager' | 'pending_hr', reason: string, note?: string) => {
    let start = addDays(today, offset)
    for (let i = 0; i < 10 && plan(employeeId, start).kind !== 'work'; i++) start = addDays(start, offset < 0 ? -1 : 1)
    const end = addDays(start, span - 1)
    const workdays = workdaysIn(start, end, (d) => plan(employeeId, d))
    const id = `contoh-${++seq}`
    const createdAt = Math.min(atWib(start, 9 * 60) - 5 * DAY, now - (2 + seq) * HOUR)
    const managerBy = managerOf(employeeId)
    const passedManager = managerBy !== null && status !== 'pending_manager'
    const decided = status === 'approved'
    requests.push({
      roomId, id, kind: 'cuti', employeeId, status, startDate: start, endDate: end, leaveType: type, days: workdays.length, reason, createdAt,
      managerBy: passedManager ? managerBy : null, managerAt: passedManager ? createdAt + 40 * MINUTE : null,
      hrBy: decided ? (employeeId === 'h01' ? 'h02' : 'h01') : null, hrAt: decided ? createdAt + 90 * MINUTE : null, note: note ?? null,
    })
    for (const date of workdays) leaveDays.push({ roomId, requestId: id, date, employeeId, charged: usesBalance(type) })
  }

  leave('k01', -62, 2, 'tahunan', 'approved', 'Acara keluarga di Solo')
  leave('k01', -33, 1, 'tahunan', 'approved', 'Mengurus dokumen kependudukan')
  leave('a01', -45, 3, 'tahunan', 'approved', 'Liburan keluarga')
  leave('k03', -20, 1, 'sakit', 'approved', 'Demam')
  leave('k07', -16, 2, 'tahunan', 'approved', 'Pernikahan saudara')
  leave('k10', -8, 1, 'sakit', 'approved', 'Sakit gigi')
  leave('k13', -26, 3, 'tahunan', 'approved', 'Mudik')
  leave('k05', -12, 2, 'tahunan', 'rejected', 'Keperluan pribadi', 'Bertepatan dengan stok opname. Mohon ajukan tanggal lain.')
  leave('k16', -20, 90, 'melahirkan', 'approved', 'Cuti melahirkan')
  leave('k18', 0, 3, 'tahunan', 'approved', 'Liburan')
  leave('k12', 0, 1, 'izin', 'approved', 'Mengantar orang tua ke rumah sakit')
  leave('k02', 5, 3, 'tahunan', 'pending_manager', 'Acara lamaran adik')
  leave('k06', 5, 2, 'tahunan', 'pending_manager', 'Renovasi rumah')
  leave('k04', -1, 1, 'sakit', 'pending_manager', 'Flu dan demam')
  leave('k13', 8, 3, 'tahunan', 'pending_hr', 'Liburan sekolah anak')
  leave('k09', 3, 1, 'izin', 'pending_hr', 'Wisuda kakak')
  leave('a01', 14, 2, 'tahunan', 'pending_hr', 'Keperluan keluarga')
  leave('h02', 10, 1, 'izin', 'pending_hr', 'Mengurus SIM')

  const onLeave = (id: string, date: string) =>
    requests.some((r) => r.employeeId === id && r.kind === 'cuti' && ['approved', 'pending_manager'].includes(r.status) && r.startDate <= date && r.endDate >= date)

  const attendance: (typeof s.attendance.$inferInsert)[] = employees.flatMap((p) =>
    eachDate(from, today).flatMap((date) => {
      const day = plan(p.id, date)
      // Peran demo absen sendiri hari ini, kecuali shift-nya sudah selesai sebelum pengunjung datang.
      const missed = day.kind === 'work' && shiftWindow(date, day.shift).end <= now
      if ((p.persona && date >= today && !missed) || onLeave(p.id, date)) return []
      const row = simulateDay(room, { id: p.id, persona: !!p.persona }, date, day, now)
      return row ? [row] : []
    }))

  // Contoh koreksi: lupa absen pulang pada hari kerja terakhir.
  const forgot = attendance.filter((a) => a.employeeId === 'k07' && a.workDate < today && !a.offline && !a.outside).at(-1)
  if (forgot) {
    forgot.checkOut = null
    requests.push({
      roomId, id: 'contoh-koreksi', kind: 'koreksi', employeeId: 'k07', status: 'pending_manager', startDate: forgot.workDate, endDate: forgot.workDate,
      startAt: forgot.checkIn, endAt: shiftWindow(forgot.workDate, forgot.shift).end + 5 * MINUTE,
      reason: 'Lupa absen pulang karena rapat sampai sore', createdAt: now - 3 * HOUR,
    })
  }
  const overtimeDay = eachDate(addDays(today, 1), addDays(today, 12)).find((d) => plan('k07', d).kind === 'work')!
  requests.push({
    roomId, id: 'contoh-lembur', kind: 'lembur', employeeId: 'k07', status: 'pending_manager', startDate: overtimeDay, endDate: overtimeDay,
    startAt: atWib(overtimeDay, 17 * 60), endAt: atWib(overtimeDay, 19 * 60 + 30), reason: 'Rekap stok akhir bulan', createdAt: now - 2 * HOUR,
  })

  const nameOf = (id: string) => PEOPLE.find((p) => p.id === id)!.name
  const label = (r: (typeof requests)[number]) => (r.kind === 'cuti' ? LEAVE_TYPES[r.leaveType!] : r.kind === 'koreksi' ? 'Koreksi absen' : 'Lembur')
  const notifications: (typeof s.notifications.$inferInsert)[] = requests.flatMap((r) => {
    const base = { roomId, id: `n-${r.id}`, createdAt: r.createdAt, href: '/persetujuan', title: `${label(r)} menunggu keputusan`, body: `${nameOf(r.employeeId)}: ${r.reason}` }
    if (r.status === 'pending_manager') return [{ ...base, employeeId: managerOf(r.employeeId)! }]
    if (r.status === 'pending_hr') return ['h01', 'h02'].filter((id) => id !== r.employeeId).map((id) => ({ ...base, id: `${base.id}-${id}`, employeeId: id }))
    if (r.employeeId === 'k01') return [{ ...base, employeeId: 'k01', href: '/pengajuan', title: `${label(r)} disetujui`, body: r.reason, createdAt: r.hrAt!, isRead: 1 }]
    return []
  })
  const auditLogs: (typeof s.auditLogs.$inferInsert)[] = requests
    .filter((r) => r.hrBy && r.createdAt > now - 60 * DAY)
    .map((r) => ({ roomId, at: r.hrAt!, actorId: r.hrBy!, action: 'pengajuan.setujui', summary: `Menyetujui ${label(r).toLowerCase()} ${nameOf(r.employeeId)}`, before: '{"status":"pending_hr"}', after: '{"status":"approved"}' }))
    .sort((a, b) => a.at - b.at)

  return { employees, holidays: HOLIDAYS.map((h) => ({ roomId, ...h })), overrides, requests, leaveDays, attendance, notifications, auditLogs }
}

export async function insertSeed(db: Conn, room: Room, now: number): Promise<void> {
  const seed = buildSeed(room, now)
  await insertChunked(seed.employees, (v) => db.insert(s.employees).values(v))
  await insertChunked(seed.holidays, (v) => db.insert(s.holidays).values(v))
  await insertChunked(seed.overrides, (v) => db.insert(s.shiftOverrides).values(v))
  await insertChunked(seed.requests, (v) => db.insert(s.requests).values(v))
  await insertChunked(seed.leaveDays, (v) => db.insert(s.leaveDays).values(v))
  await insertChunked(seed.attendance, (v) => db.insert(s.attendance).values(v))
  await insertChunked(seed.notifications, (v) => db.insert(s.notifications).values(v))
  await insertChunked(seed.auditLogs, (v) => db.insert(s.auditLogs).values(v))
}
