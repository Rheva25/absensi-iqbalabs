import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { atWib, DAY, MINUTE } from '@/domain/time'
import { listEmployees, loadDays, type Ctx } from '@/server/planner'
import * as s from '@/server/schema'
import { deleteHoliday, saveEmployee, saveHoliday, saveSettings, setShift, copyPreviousWeek } from '@/server/services/admin'
import { dayEvents, recordEvent, reviewAttendance } from '@/server/services/attendance'
import { readFile, saveFile } from '@/server/services/common'
import { listAudit, monthRecap } from '@/server/services/monitor'
import { cancelRequest, decideRequest, inbox, leaveBalance, previewLeave, submitCorrection, submitLeave, submitOvertime } from '@/server/services/requests'
import { db, event, makeRoom, NOW, recordOf, requestOf, setup } from './helpers'

beforeAll(setup)
// NOW = Rabu 18 Nov 2026. Senin berikutnya 23 Nov.
const cuti = (start: string, end: string, type: any = 'tahunan') => ({ type, start, end, reason: 'Acara keluarga' })
const sisa = async (c: Ctx, year = 2026) => (await leaveBalance(db(), c.me, year)).remaining
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

describe('absen', () => {
  it('alur sehari penuh', async () => {
    const { room, as, today } = await makeRoom()
    await recordEvent(await as('k01', atWib(today, 8 * 60 + 5)), event('k01', { photo: JPG.toString('base64') }))
    await recordEvent(await as('k01', atWib(today, 12 * 60)), event('k01', { type: 'break_start' }))
    await recordEvent(await as('k01', atWib(today, 13 * 60)), event('k01', { type: 'break_end' }))
    await recordEvent(await as('k01', atWib(today, 17 * 60)), event('k01', { type: 'out', photo: JPG.toString('base64') }))
    expect(await recordOf(room.id, 'k01', today)).toMatchObject({ checkIn: atWib(today, 485), checkOut: atWib(today, 1020), noPhoto: false, review: 'none' })
  })
  it('ID yang sama dikirim dua kali, juga bersamaan, menghasilkan satu catatan', async () => {
    const { room, as } = await makeRoom()
    const ctx = await as('k01'), e = event('k01')
    const results = await Promise.all([recordEvent(ctx, e), recordEvent(ctx, { ...e, offlineAt: NOW - MINUTE })])
    expect(results.map((r) => r.duplicate).sort()).toEqual([false, true])
    expect(await db().select().from(s.attendanceEvents).where(eq(s.attendanceEvents.roomId, room.id))).toHaveLength(1)
  })
  it('dua absen masuk bersamaan dengan ID berbeda: hanya satu yang diterima', async () => {
    const { as } = await makeRoom()
    const ctx = await as('k01')
    const r = await Promise.allSettled([recordEvent(ctx, event('k01')), recordEvent(ctx, event('k01'))])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
  })
  it('di luar kantor wajib beralasan dan ditandai untuk ditinjau', async () => {
    const { room, as, today } = await makeRoom()
    const ctx = await as('k01')
    await expect(recordEvent(ctx, event('k01', { locationMode: 'sim_luar' }))).rejects.toThrow(/luar area/)
    await expect(recordEvent(ctx, event('k01', { locationMode: 'none' }))).rejects.toThrow(/luar area/)
    await recordEvent(ctx, event('k01', { locationMode: 'sim_luar', reason: 'Kunjungan pelanggan' }))
    expect(await recordOf(room.id, 'k01', today)).toMatchObject({ outside: true, review: 'pending' })
    await expect(reviewAttendance(await as('a02'), 'k01', today, true, '')).rejects.toThrow(/akses/)
    await reviewAttendance(await as('a01'), 'k01', today, true, '')
    expect((await recordOf(room.id, 'k01', today))!.review).toBe('valid')
  })
  it('absen offline memakai jam perangkat, ditandai, dan ditolak setelah 24 jam', async () => {
    const { room, as, today } = await makeRoom()
    await recordEvent(await as('k01'), event('k01', { offlineAt: atWib(today, 8 * 60) }))
    expect(await recordOf(room.id, 'k01', today)).toMatchObject({ checkIn: atWib(today, 480), offline: true, review: 'pending' })
    await expect(recordEvent(await as('k01'), event('k01', { type: 'out', offlineAt: NOW - DAY - 1 }))).rejects.toThrow(/24 jam/)
  })
  it('menolak absen atas nama orang lain', async () => {
    const { as } = await makeRoom()
    await expect(recordEvent(await as('a01'), event('k01'))).rejects.toThrow(/peran lain/)
  })
})

describe('cuti', () => {
  it('atasan lalu HR; saldo dicadangkan sejak diajukan', async () => {
    const { room, as } = await makeRoom()
    const dimas = await as('k01')
    const awal = await sisa(dimas)
    const id = await submitLeave(dimas, cuti('2026-11-23', '2026-11-25'), null)
    expect(await sisa(dimas)).toBe(awal - 3)
    await expect(decideRequest(await as('h01'), id, true, '')).rejects.toThrow(/bukan penyetuju/)
    await decideRequest(await as('a01'), id, true, '')
    await expect(decideRequest(await as('a01'), id, true, '')).rejects.toThrow(/bukan penyetuju/)
    await decideRequest(await as('h01'), id, true, '')
    expect(await requestOf(room.id, id)).toMatchObject({ status: 'approved', managerBy: 'a01', hrBy: 'h01', days: 3 })
    expect(await sisa(dimas)).toBe(awal - 3)
  })
  it('ditolak wajib beralasan dan mengembalikan saldo', async () => {
    const { as } = await makeRoom()
    const dimas = await as('k01'), awal = await sisa(dimas)
    const id = await submitLeave(dimas, cuti('2026-11-23', '2026-11-25'), null)
    await expect(decideRequest(await as('a01'), id, false, ' ')).rejects.toThrow(/alasan/)
    await decideRequest(await as('a01'), id, false, 'Tim kekurangan orang')
    expect(await sisa(dimas)).toBe(awal)
  })
  it('dua cuti bersamaan tidak bisa melebihi saldo', async () => {
    const { room, as } = await makeRoom()
    await db().update(s.employees).set({ annualQuota: 6 }).where(and(eq(s.employees.roomId, room.id), eq(s.employees.id, 'k01')))
    const dimas = await as('k01')
    const r = await Promise.allSettled([submitLeave(dimas, cuti('2026-11-23', '2026-11-25'), null), submitLeave(dimas, cuti('2026-12-01', '2026-12-03'), null)])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(await sisa(dimas)).toBe(0)
  })
  it('dua persetujuan bersamaan hanya tercatat satu', async () => {
    const { as } = await makeRoom()
    const id = await submitLeave(await as('k01'), cuti('2026-11-23', '2026-11-23'), null)
    await decideRequest(await as('a01'), id, true, '')
    const [h1, h2] = [await as('h01'), await as('h02')]
    const r = await Promise.allSettled([decideRequest(h1, id, true, ''), decideRequest(h2, id, false, 'Tidak bisa')])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
  })
  it('libur baru mengembalikan saldo, menghapusnya memotong lagi, keduanya diaudit', async () => {
    const { room, as } = await makeRoom()
    const dimas = await as('k01'), hr = await as('h01'), awal = await sisa(dimas)
    const id = await submitLeave(dimas, cuti('2026-11-23', '2026-11-25'), null)
    await decideRequest(await as('a01'), id, true, ''); await decideRequest(hr, id, true, '')
    await saveHoliday(hr, { date: '2026-11-24', name: 'Hari jadi perusahaan', kind: 'perusahaan' })
    expect(await sisa(dimas)).toBe(awal - 2)
    expect((await requestOf(room.id, id)).days).toBe(2)
    expect((await listAudit(hr)).some((a) => a.action === 'cuti.sesuaikan' && a.summary.includes('Dimas'))).toBe(true)
    await deleteHoliday(hr, '2026-11-24')
    expect(await sisa(dimas)).toBe(awal - 3)
  })
  it('cuti lintas tahun memotong tahun masing-masing', async () => {
    const { as } = await makeRoom()
    const dimas = await as('k01'), awal = await sisa(dimas)
    await submitLeave(dimas, cuti('2026-12-30', '2027-01-06'), null) // kerja: 30, 31, 4, 6
    expect(await sisa(dimas)).toBe(awal - 2)
    expect(await sisa(dimas, 2027)).toBe(10)
  })
  it('sakit 2 hari wajib lampiran; isi berkas diperiksa', async () => {
    const { as } = await makeRoom()
    const dimas = await as('k01')
    await expect(submitLeave(dimas, cuti('2026-11-16', '2026-11-17', 'sakit'), null)).rejects.toThrow(/[Ll]ampiran/)
    await expect(submitLeave(dimas, cuti('2026-11-16', '2026-11-17', 'sakit'), Buffer.from('<script>'))).rejects.toThrow(/JPG, PNG, atau PDF/)
    await submitLeave(dimas, cuti('2026-11-16', '2026-11-17', 'sakit'), JPG)
  })
  it('membatalkan: pengaju sebelum mulai, HR sesudahnya', async () => {
    const { as } = await makeRoom()
    const id = await submitLeave(await as('k01'), cuti('2026-11-23', '2026-11-25'), null)
    await expect(cancelRequest(await as('k02'), id)).rejects.toThrow()
    await expect(cancelRequest(await as('k01', atWib('2026-11-23', 540)), id)).rejects.toThrow(/HR/)
    await cancelRequest(await as('h01', atWib('2026-11-23', 540)), id)
    await expect(cancelRequest(await as('h01'), id)).rejects.toThrow(/tidak aktif/)
  })
  it('pratinjau menampilkan hari terpotong dan rekan yang cuti', async () => {
    const { as } = await makeRoom()
    const p = (await previewLeave(await as('k01'), 'tahunan', '2026-11-20', '2026-11-26'))!
    expect(p).toMatchObject({ days: 5, skipped: 2 })
    expect(p.colleagues.map((c) => c.name)).toContain('Fitri Handayani')
  })
  it('HR tidak bisa memutuskan pengajuannya sendiri dan tidak melihatnya di kotak', async () => {
    const { as } = await makeRoom()
    const id = await submitLeave(await as('h01'), cuti('2026-11-23', '2026-11-23'), null)
    expect((await inbox(await as('h01'))).some((i) => i.row.id === id)).toBe(false)
    await expect(decideRequest(await as('h01'), id, true, '')).rejects.toThrow()
    await decideRequest(await as('h02'), id, true, '')
  })
})

describe('koreksi dan lembur', () => {
  it('koreksi mengubah absen dan menyimpan jam asli', async () => {
    const { room, as } = await makeRoom()
    const before = (await recordOf(room.id, 'k01', '2026-11-17'))!
    const id = await submitCorrection(await as('k01'), { date: '2026-11-17', checkIn: '08:00', checkOut: '18:00', reason: 'Mesin absen bermasalah' })
    await expect(submitCorrection(await as('k01'), { date: '2026-11-17', checkIn: '08:00', checkOut: '18:30', reason: 'x' })).rejects.toThrow(/Sudah ada/)
    await decideRequest(await as('a01'), id, true, '')
    expect(await recordOf(room.id, 'k01', '2026-11-17')).toMatchObject({
      checkIn: atWib('2026-11-17', 480), checkOut: atWib('2026-11-17', 1080), corrected: true, origCheckIn: before.checkIn, origCheckOut: before.checkOut,
    })
  })
  it('menolak koreksi masa depan, terbalik, dan tanpa jadwal', async () => {
    const { as } = await makeRoom()
    const c = (date: string, checkIn = '08:00', checkOut = '17:00') => as('k01').then((x) => submitCorrection(x, { date, checkIn, checkOut, reason: 'Lupa' }))
    await expect(c('2026-11-19')).rejects.toThrow(); await expect(c('2026-11-18')).rejects.toThrow(/belum terjadi/)
    await expect(c('2026-11-17', '17:00', '08:00')).rejects.toThrow(/setelah jam masuk/); await expect(c('2026-11-15')).rejects.toThrow(/jadwal/)
  })
  it('lembur maksimal 4 jam pada hari kerja dan tidak bertumpuk dengan shift', async () => {
    const { as } = await makeRoom()
    const l = (start: string, end: string) => as('k01').then((x) => submitOvertime(x, { date: '2026-11-19', start, end, reason: 'Stok opname' }))
    await expect(l('16:00', '18:00')).rejects.toThrow(/bertumpuk/); await expect(l('17:00', '21:30')).rejects.toThrow(/4 jam/)
    await l('17:00', '21:00')
  })
})

describe('kelola oleh HR', () => {
  it('shift pada hari yang sudah libur menjadi piket', async () => {
    const { room, as } = await makeRoom()
    const hr = await as('h01')
    await setShift(hr, { employeeId: 'k14', date: '2026-11-24', shift: 'pagi' })
    await saveHoliday(hr, { date: '2026-11-24', name: 'Libur khusus', kind: 'perusahaan' })
    const people = await listEmployees(db(), room.id)
    const plan = async (id: string) => (await loadDays(db(), room, people, '2026-11-24', '2026-11-24', NOW))(id, '2026-11-24').plan.kind
    expect(await plan('k14')).toBe('holiday')
    await setShift(hr, { employeeId: 'k14', date: '2026-11-24', shift: 'pagi' })
    expect(await plan('k14')).toBe('work')
    await expect(setShift(hr, { employeeId: 'k14', date: '2026-11-17', shift: 'pagi' })).rejects.toThrow(/lewat/)
  })
  it('menyalin minggu lalu', async () => {
    const { room, as } = await makeRoom()
    const hr = await as('h01')
    await setShift(hr, { employeeId: 'k14', date: '2026-11-20', shift: 'siang' })
    expect((await copyPreviousWeek(hr, '2026-11-23', 'teknologi')).changed).toBe(1)
    expect((await copyPreviousWeek(hr, '2026-11-23', 'teknologi')).changed).toBe(0)
    const p = await listEmployees(db(), room.id)
    expect((await loadDays(db(), room, p, '2026-11-27', '2026-11-27', NOW))('k14', '2026-11-27').plan).toMatchObject({ shift: 'siang' })
  })
  it('mengubah hari kerja atau toleransi tidak mengubah riwayat', async () => {
    const { as } = await makeRoom()
    const hr = await as('h01')
    const before = (await monthRecap(hr, '2026-10')).find((r) => r.person.id === 'k14')!
    await saveEmployee(hr, { id: 'k14', name: 'Intan Permata', position: 'Pengembang Frontend', department: 'teknologi', managerId: 'a03', defaultShift: 'siang', workdays: [1, 2, 3, 4, 5, 6], annualQuota: 12 })
    const { officeName, officeLat, officeLng, radiusM, defaultQuota } = hr.room
    await saveSettings(hr, { officeName, officeLat, officeLng, radiusM, defaultQuota, toleranceMin: 0 })
    const { person: _a, ...now } = (await monthRecap(await as('h01'), '2026-10')).find((r) => r.person.id === 'k14')!
    const { person: _b, ...old } = before
    expect(now).toEqual(old)
  })
  it('karyawan baru tidak punya Alpa sebelum tanggal masuk', async () => {
    const { as } = await makeRoom()
    const hr = await as('h01')
    await saveEmployee(hr, { name: 'Orang Baru', position: 'Staf', department: 'teknologi', managerId: 'a03', defaultShift: 'reguler', workdays: [1, 2, 3, 4, 5], annualQuota: 12 })
    expect((await monthRecap(hr, '2026-11')).find((r) => r.person.name === 'Orang Baru')).toMatchObject({ workdays: 0, absent: 0 })
  })
})

describe('hak akses', () => {
  it('karyawan dan atasan ditolak saat memanggil fungsi HR', async () => {
    const { as } = await makeRoom()
    for (const id of ['k01', 'a01']) {
      const c = await as(id)
      const { officeName, officeLat, officeLng, radiusM, defaultQuota, toleranceMin } = c.room
      for (const call of [
        () => saveHoliday(c, { date: '2026-11-24', name: 'X', kind: 'perusahaan' }), () => deleteHoliday(c, '2026-12-25'),
        () => setShift(c, { employeeId: 'k02', date: '2026-11-24', shift: 'off' }), () => copyPreviousWeek(c, '2026-11-23', 'teknologi'),
        () => saveEmployee(c, { id, name: 'Xx', position: 'Xx', department: 'sdm', managerId: 'a01', defaultShift: 'pagi', workdays: [1], annualQuota: 60 }),
        () => saveSettings(c, { officeName, officeLat, officeLng, radiusM, defaultQuota, toleranceMin }),
      ]) await expect(call()).rejects.toThrow(/akses/)
      expect(await listAudit(c)).toEqual([])
    }
  })
  it('atasan hanya melihat timnya', async () => {
    const { as, today } = await makeRoom()
    const a = await as('a01')
    expect((await monthRecap(a, '2026-11')).every((r) => r.person.managerId === 'a01')).toBe(true)
    expect(await dayEvents(a, 'k13', today)).toBeNull()
    expect(await dayEvents(a, 'k02', today)).not.toBeNull()
    expect(await dayEvents(await as('k01'), 'k02', today)).toBeNull()
  })
  it('ruang lain tidak bisa dibaca atau diubah', async () => {
    const A = await makeRoom(), B = await makeRoom()
    const id = await submitLeave(await A.as('k01'), cuti('2026-11-23', '2026-11-23'), null)
    await expect(decideRequest(await B.as('a01'), id, true, '')).rejects.toThrow(/tidak ditemukan/)
    await expect(cancelRequest(await B.as('h01'), id)).rejects.toThrow(/tidak ditemukan/)
    const file = await saveFile(db(), await A.as('k01'), JPG, false)
    expect(await readFile(await B.as('k01'), file)).toBeNull()
    expect(await readFile(await B.as('h01'), file)).toBeNull()
    expect(await readFile(await A.as('k02'), file)).toBeNull()
    expect(await readFile(await A.as('a02'), file)).toBeNull()
    expect(await readFile(await A.as('a01'), file)).not.toBeNull()
    await saveHoliday(await A.as('h01'), { date: '2026-11-24', name: 'Hanya A', kind: 'perusahaan' })
    const rows = await db().select().from(s.holidays).where(and(eq(s.holidays.roomId, B.room.id), eq(s.holidays.date, '2026-11-24')))
    expect(rows).toHaveLength(0)
  })
})
