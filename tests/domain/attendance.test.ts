import { describe, expect, it } from 'vitest'
import { atWib, HOUR } from '@/domain/time'
import { activeWorkDate, checkEvent, dayStatus, workedMinutes, type AttendanceRecord } from '@/domain/attendance'
import type { DayPlan } from '@/domain/schedule'

const D = '2026-12-30'
const reguler: DayPlan = { kind: 'work', shift: 'reguler', onHoliday: false }
const malam: DayPlan = { kind: 'work', shift: 'malam', onHoliday: false }
const libur: DayPlan = { kind: 'holiday', name: 'Tahun Baru' }
const rec = (p: Partial<AttendanceRecord> = {}): AttendanceRecord => ({ checkIn: null, breakStart: null, breakEnd: null, checkOut: null, ...p })
const t = (h: number, m = 0, date = D) => atWib(date, h * 60 + m)
const status = (plan: DayPlan, record: AttendanceRecord | null, now: number, leave: any = null) =>
  dayStatus({ date: D, plan, record, leave, now, toleranceMin: 10 })

describe('status harian', () => {
  it('masuk 08.10 masih Hadir, 08.11 Terlambat 11 menit', () => {
    expect(status(reguler, rec({ checkIn: t(8, 10), checkOut: t(17) }), t(18)).status).toBe('hadir')
    const late = status(reguler, rec({ checkIn: t(8, 11), checkOut: t(17) }), t(18))
    expect(late).toMatchObject({ status: 'terlambat', lateMin: 11 })
  })
  it('detik ke-59 pada menit toleransi tidak dihitung terlambat', () => {
    expect(status(reguler, rec({ checkIn: t(8, 10) + 59_000, checkOut: t(17) }), t(18)).status).toBe('hadir')
  })
  it('pulang sebelum shift berakhir menjadi Pulang cepat', () => {
    expect(status(reguler, rec({ checkIn: t(8), checkOut: t(16, 30) }), t(18))).toMatchObject({ status: 'pulang_cepat', earlyMin: 30 })
  })
  it('terlambat dan pulang cepat: status Terlambat, menit pulang cepat tetap tercatat', () => {
    expect(status(reguler, rec({ checkIn: t(9), checkOut: t(16) }), t(18))).toMatchObject({ status: 'terlambat', lateMin: 60, earlyMin: 60 })
  })
  it('Alpa baru ditetapkan setelah shift berakhir', () => {
    expect(status(reguler, null, t(16, 59)).status).toBe('belum')
    expect(status(reguler, null, t(17)).status).toBe('alpa')
  })
  it('shift malam: Alpa baru pada 06.00 hari berikutnya', () => {
    expect(status(malam, null, t(5, 59, '2026-12-31')).status).toBe('belum')
    expect(status(malam, null, t(6, 0, '2026-12-31')).status).toBe('alpa')
  })
  it('lupa absen pulang menjadi Tidak lengkap setelah 6 jam', () => {
    const r = rec({ checkIn: t(8) })
    expect(status(reguler, r, t(22, 59)).status).toBe('hadir')
    expect(status(reguler, r, t(23, 1)).status).toBe('tidak_lengkap')
  })
  it('cuti, sakit, izin, libur, dan hari tanpa jadwal', () => {
    expect(status(reguler, null, t(18), 'tahunan').status).toBe('cuti')
    expect(status(reguler, null, t(18), 'melahirkan').status).toBe('cuti')
    expect(status(reguler, null, t(18), 'sakit').status).toBe('sakit')
    expect(status(reguler, null, t(18), 'izin').status).toBe('izin')
    expect(status(libur, null, t(18), 'tahunan').status).toBe('libur')
    expect(status({ kind: 'off' }, null, t(18)).status).toBe('off')
  })
})

describe('tanggal kerja aktif', () => {
  const pick = (now: number, yPlan: DayPlan, yRec: AttendanceRecord | null) =>
    activeWorkDate({ now, yesterday: { plan: yPlan, record: yRec } })
  it('absen shift malam pukul 02.00 dihitung pada tanggal mulai shift', () => {
    expect(pick(t(2, 0, '2026-12-31'), malam, null)).toBe(D)
    expect(pick(t(5, 30, '2026-12-31'), malam, rec({ checkIn: t(22) }))).toBe(D)
  })
  it('pulang setelah 06.00 masih milik shift malam', () => {
    expect(pick(t(6, 20, '2026-12-31'), malam, rec({ checkIn: t(22) }))).toBe(D)
  })
  it('lupa pulang kemarin tidak menghalangi absen hari ini', () => {
    expect(pick(t(7, 30, '2026-12-31'), reguler, rec({ checkIn: t(8) }))).toBe('2026-12-31')
  })
  it('shift malam yang sudah selesai berpindah ke hari ini', () => {
    expect(pick(t(6, 30, '2026-12-31'), malam, rec({ checkIn: t(22), checkOut: t(6, 5, '2026-12-31') }))).toBe('2026-12-31')
  })
})

describe('pemeriksaan absen', () => {
  const chk = (type: any, record: AttendanceRecord | null, at: number, extra: any = {}) =>
    checkEvent({ type, at, date: D, plan: reguler, record, leave: null, ...extra })
  it('menolak absen masuk dua kali', () => expect(chk('in', rec({ checkIn: t(8) }), t(9)).ok).toBe(false))
  it('menolak absen pulang sebelum masuk', () => expect(chk('out', null, t(17)).ok).toBe(false))
  it('menolak absen pulang dua kali', () => expect(chk('out', rec({ checkIn: t(8), checkOut: t(17) }), t(18)).ok).toBe(false))
  it('menolak waktu yang mundur', () => expect(chk('out', rec({ checkIn: t(9) }), t(8, 30)).ok).toBe(false))
  it('menolak masuk setelah shift berakhir', () => expect(chk('in', null, t(17, 5))).toMatchObject({ ok: false }))
  it('menolak saat libur atau cuti', () => {
    expect(chk('in', null, t(8), { plan: libur }).ok).toBe(false)
    expect(chk('in', null, t(8), { leave: 'tahunan' }).ok).toBe(false)
  })
  it('istirahat harus berurutan dan selesai sebelum pulang', () => {
    expect(chk('break_end', rec({ checkIn: t(8) }), t(12)).ok).toBe(false)
    expect(chk('break_start', rec({ checkIn: t(8) }), t(12)).ok).toBe(true)
    expect(chk('break_start', rec({ checkIn: t(8), breakStart: t(12), breakEnd: t(13) }), t(14)).ok).toBe(false)
    expect(chk('out', rec({ checkIn: t(8), breakStart: t(12) }), t(17)).ok).toBe(false)
  })
  it('jam kerja tidak menghitung istirahat', () => {
    expect(workedMinutes(rec({ checkIn: t(8), breakStart: t(12), breakEnd: t(13), checkOut: t(17) }))).toBe(480)
  })
})

describe('absen offline', async () => {
  const { checkOfflineTime } = await import('@/domain/attendance')
  const now = t(12)
  it('menerima sampai tepat 24 jam dan menolak sesudahnya', () => {
    expect(checkOfflineTime(now - 24 * HOUR, now).ok).toBe(true)
    expect(checkOfflineTime(now - 24 * HOUR - 1, now).ok).toBe(false)
  })
  it('menolak jam perangkat yang mendahului server lebih dari 2 menit', () => {
    expect(checkOfflineTime(now + 60_000, now).ok).toBe(true)
    expect(checkOfflineTime(now + 3 * 60_000, now).ok).toBe(false)
  })
})
