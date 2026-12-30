import { and, asc, eq, gte, lte } from 'drizzle-orm'
import type { Metadata } from 'next'
import { FilterSelect } from '@/components/filter'
import { PageHeader } from '@/components/ui'
import { wibDate, yearOf } from '@/domain/time'
import { HolidayManager } from '@/features/kelola/holiday-manager'
import { holidays } from '@/server/schema'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Hari libur' }

export default async function Libur({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const ctx = await requirePage('hr')
  const today = wibDate(ctx.now)
  const asked = (await searchParams).tahun
  const year = asked === '2026' || asked === '2027' ? asked : String(Math.min(2027, Math.max(2026, yearOf(today))))
  const rows = await ctx.db.select({ date: holidays.date, name: holidays.name, kind: holidays.kind }).from(holidays)
    .where(and(eq(holidays.roomId, ctx.room.id), gte(holidays.date, `${year}-01-01`), lte(holidays.date, `${year}-12-31`))).orderBy(asc(holidays.date))
  return (
    <HolidayManager rows={rows} today={today} year={year}
      header={<PageHeader title="Hari libur" note={<>Libur nasional dan cuti bersama mengikuti <a className="font-semibold text-accent underline underline-offset-2" target="_blank" rel="noreferrer" href={`https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_${year}`}>SKB 3 Menteri {year}</a>.</>}>
        <FilterSelect name="tahun" label="Tahun" value={year} options={['2026', '2027'].map((y) => ({ value: y, label: y }))} /></PageHeader>} />
  )
}
