import { describe, expect, it } from 'vitest'
import { resolveDay, type EmployeeSchedule } from '@/domain/schedule'
import { balance, validateLeave, workdaysIn } from '@/domain/leave'
import { canDecide, initialStage, nextStatus } from '@/domain/approval'

const emp: EmployeeSchedule = { defaultShift: 'reguler', workdays: [1, 2, 3, 4, 5] }
const holidays = new Map([['2027-01-01', 'Tahun Baru 2027 Masehi'], ['2027-01-05', 'Isra Mikraj']])
const planFor = (overrides = new Map()) => (date: string) =>
  resolveDay({ date, employee: emp, override: overrides.get(date) ?? null, holidayName: holidays.get(date) ?? null })

describe('jadwal', () => {
  it('hari libur mengalahkan jadwal, kecuali piket libur', () => {
    expect(planFor()('2027-01-01').kind).toBe('holiday')
    expect(planFor(new Map([['2027-01-01', { shift: 'pagi', onHoliday: false }]]))('2027-01-01').kind).toBe('holiday')
    expect(planFor(new Map([['2027-01-01', { shift: 'pagi', onHoliday: true }]]))('2027-01-01')).toMatchObject({ kind: 'work', shift: 'pagi' })
  })
  it('pengganti OFF dan akhir pekan tidak bekerja', () => {
    expect(planFor(new Map([['2026-12-30', { shift: 'off', onHoliday: false }]]))('2026-12-30').kind).toBe('off')
    expect(planFor()('2027-01-02').kind).toBe('off')
  })
})

describe('cuti', () => {
  it('tidak menghitung libur dan akhir pekan', () => {
    // Rab 30 Des - Rab 6 Jan: 30, 31, 4, 6 (1 & 5 Jan libur, 2-3 akhir pekan)
    expect(workdaysIn('2026-12-30', '2027-01-06', planFor())).toEqual(['2026-12-30', '2026-12-31', '2027-01-04', '2027-01-06'])
  })
  it('cuti lintas tahun memotong saldo masing-masing tahun', () => {
    const days = workdaysIn('2026-12-30', '2027-01-06', planFor()).map((date) => ({ date, charged: true, status: 'approved' as const }))
    expect(balance(12, days, 2026)).toMatchObject({ used: 2, remaining: 10 })
    expect(balance(12, days, 2027)).toMatchObject({ used: 2, remaining: 10 })
  })
  it('pengajuan yang menunggu mencadangkan saldo, yang ditolak tidak', () => {
    const d = (status: any) => ({ date: '2026-06-02', charged: true, status })
    expect(balance(12, [d('pending_manager'), d('pending_hr'), d('approved'), d('rejected'), d('cancelled')], 2026))
      .toEqual({ quota: 12, used: 1, reserved: 2, remaining: 9 })
  })

  const base = { type: 'tahunan' as const, start: '2027-01-04', end: '2027-01-06', today: '2026-12-30', reason: 'Acara keluarga', hasAttachment: false, workdays: ['2027-01-04', '2027-01-06'], active: [], remainingByYear: { 2027: 12 } }
  const err = (p: object) => { const r = validateLeave({ ...base, ...p }); return r.ok ? null : r.message }
  it('menerima pengajuan yang sah', () => expect(err({})).toBeNull())
  it('menolak saldo kurang dan menyebut tahunnya', () => expect(err({ remainingByYear: { 2027: 1 } })).toMatch(/2027/))
  it('menolak bertumpuk, termasuk pada hari ujung', () => {
    expect(err({ active: [{ start: '2027-01-06', end: '2027-01-08' }] })).toMatch(/bertumpuk/)
    expect(err({ active: [{ start: '2027-01-07', end: '2027-01-08' }] })).toBeNull()
  })
  it('menolak rentang terbalik, tanpa hari kerja, dan tanggal lampau', () => {
    expect(err({ end: '2027-01-03' })).toBeTruthy()
    expect(err({ workdays: [] })).toBeTruthy()
    expect(err({ start: '2026-12-29' })).toBeTruthy()
  })
  it('sakit boleh mundur, wajib lampiran bila lebih dari 1 hari, dan tidak memotong saldo', () => {
    const s = { type: 'sakit', start: '2026-12-28', end: '2026-12-28', workdays: ['2026-12-28'], remainingByYear: {} }
    expect(err(s)).toBeNull()
    expect(err({ ...s, end: '2026-12-29', workdays: ['2026-12-28', '2026-12-29'] })).toMatch(/[Ll]ampiran/)
    expect(err({ ...s, end: '2026-12-29', workdays: ['2026-12-28', '2026-12-29'], hasAttachment: true })).toBeNull()
  })
})

describe('persetujuan', () => {
  const person = (id: string, role: any, managerId: string | null = null) => ({ id, role, managerId })
  const dimas = person('e1', 'karyawan', 'm1'), m1 = person('m1', 'atasan'), m2 = person('m2', 'atasan'), hr1 = person('h1', 'hr'), hr2 = person('h2', 'hr')
  it('cuti karyawan: atasan lalu HR', () => {
    expect(initialStage(dimas)).toBe('pending_manager')
    expect(nextStatus('cuti', 'pending_manager', true)).toBe('pending_hr')
    expect(nextStatus('cuti', 'pending_hr', true)).toBe('approved')
    expect(nextStatus('cuti', 'pending_manager', false)).toBe('rejected')
  })
  it('koreksi dan lembur selesai di atasan', () => {
    expect(nextStatus('koreksi', 'pending_manager', true)).toBe('approved')
    expect(nextStatus('lembur', 'pending_manager', true)).toBe('approved')
  })
  it('pengajuan atasan dan HR langsung ke HR', () => {
    expect(initialStage(m1)).toBe('pending_hr')
    expect(initialStage(hr1)).toBe('pending_hr')
  })
  it('hanya atasan langsung atau HR lain yang boleh memutuskan', () => {
    expect(canDecide(m1, dimas, 'pending_manager')).toBe(true)
    expect(canDecide(m2, dimas, 'pending_manager')).toBe(false)
    expect(canDecide(hr1, dimas, 'pending_manager')).toBe(false)
    expect(canDecide(hr1, dimas, 'pending_hr')).toBe(true)
    expect(canDecide(hr1, hr1, 'pending_hr')).toBe(false)
    expect(canDecide(hr2, hr1, 'pending_hr')).toBe(true)
    expect(canDecide(dimas, dimas, 'pending_manager')).toBe(false)
    expect(canDecide(hr1, dimas, 'approved')).toBe(false)
  })
})
