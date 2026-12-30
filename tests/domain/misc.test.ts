import { describe, expect, it } from 'vitest'
import { addDays, atWib, eachDate, isDate, wibDate, wibMinutes } from '@/domain/time'
import { distanceMeters } from '@/domain/geo'
import { csvCell, toCsv } from '@/domain/csv'
import { HOLIDAYS } from '@/domain/holidays'
import { shiftWindow } from '@/domain/shifts'

describe('waktu WIB', () => {
  it('pergantian hari terjadi pada 17.00 UTC', () => {
    expect(wibDate(Date.UTC(2026, 11, 31, 16, 59))).toBe('2026-12-31')
    expect(wibDate(Date.UTC(2026, 11, 31, 17, 0))).toBe('2027-01-01')
    expect(wibMinutes(Date.UTC(2026, 11, 31, 17, 5))).toBe(5)
  })
  it('tanggal melewati bulan, tahun, dan kabisat', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(eachDate('2026-12-30', '2027-01-02')).toHaveLength(4)
    expect(isDate('2027-02-30')).toBe(false)
    expect(isDate('2027-02-28')).toBe(true)
  })
  it('shift malam berakhir pada hari berikutnya', () => {
    expect(shiftWindow('2026-12-31', 'malam')).toEqual({ start: atWib('2026-12-31', 22 * 60), end: atWib('2027-01-01', 6 * 60) })
  })
})

it('jarak dua titik di Jakarta', () => {
  const monas = { lat: -6.17539, lng: 106.82715 }
  expect(distanceMeters(monas, monas)).toBe(0)
  expect(distanceMeters(monas, { lat: -6.19496, lng: 106.82306 })).toBeGreaterThan(2100)
  expect(distanceMeters(monas, { lat: -6.19496, lng: 106.82306 })).toBeLessThan(2350)
})

it('CSV tidak menjalankan rumus dan mengapit karakter khusus', () => {
  expect(csvCell('=1+1')).toBe("'=1+1")
  expect(csvCell('+62')).toBe("'+62")
  expect(csvCell('@a')).toBe("'@a")
  expect(csvCell('a;b"c')).toBe('"a;b""c"')
  expect(csvCell(-5)).toBe('-5')
  expect(toCsv([['a', 1], ['b', 2]])).toBe('\uFEFFa;1\r\nb;2\r\n')
})

it('hari libur resmi: jumlah sesuai SKB', () => {
  const n = (y: string, k: string) => HOLIDAYS.filter((h) => h.date.startsWith(y) && h.kind === k).length
  expect([n('2026', 'nasional'), n('2026', 'cuti_bersama'), n('2027', 'nasional'), n('2027', 'cuti_bersama')]).toEqual([17, 8, 18, 8])
  expect(new Set(HOLIDAYS.map((h) => h.date)).size).toBe(HOLIDAYS.length)
})
