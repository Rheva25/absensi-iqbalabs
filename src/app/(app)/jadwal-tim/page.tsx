import type { Metadata } from 'next'
import { FilterSelect } from '@/components/filter'
import { StepNav } from '@/components/month-nav'
import { PageHeader } from '@/components/ui'
import { DEPARTMENTS } from '@/domain/departments'
import { addDays, dateRange, eachDate, isDate, startOfWeek, wibDate } from '@/domain/time'
import { ShiftGrid } from '@/features/kelola/shift-grid'
import { loadDays } from '@/server/planner'
import { scopePeople } from '@/server/services/monitor'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Jadwal tim' }

export default async function JadwalTim({ searchParams }: { searchParams: Promise<{ minggu?: string; departemen?: string }> }) {
  const ctx = await requirePage('atasan', 'hr')
  const query = await searchParams
  const today = wibDate(ctx.now), hr = ctx.me.role === 'hr'
  const current = startOfWeek(today)
  const asked = query.minggu && isDate(query.minggu) ? startOfWeek(query.minggu) : current
  const week = asked < addDays(current, -84) ? addDays(current, -84) : asked > addDays(current, 84) ? addDays(current, 84) : asked
  const department = hr ? (query.departemen && query.departemen in DEPARTMENTS ? query.departemen : 'operasional') : ''
  const people = await scopePeople(ctx, department || null)
  const dates = eachDate(week, addDays(week, 6))
  const cell = await loadDays(ctx.db, ctx.room, people, week, dates.at(-1)!, ctx.now)
  const link = (w: string) => `/jadwal-tim?minggu=${w}${department ? `&departemen=${department}` : ''}`
  return (
    <>
      <PageHeader title="Jadwal tim" note={hr ? 'Klik satu hari untuk mengubah shift. Jadwal yang sudah lewat terkunci.' : 'Perubahan jadwal dilakukan oleh HR.'}>
        {hr && <FilterSelect name="departemen" label="Departemen" value={department} options={Object.entries(DEPARTMENTS).map(([value, label]) => ({ value, label }))} />}
        <StepNav label={dateRange(week, dates.at(-1)!)} prev={week > addDays(current, -84) ? link(addDays(week, -7)) : null} next={week < addDays(current, 84) ? link(addDays(week, 7)) : null} prevLabel="Minggu sebelumnya" nextLabel="Minggu berikutnya" />
      </PageHeader>
      <ShiftGrid editable={hr} today={today} week={week} department={department} dates={dates} rows={people.map((p) => ({ id: p.id, name: p.name, days: dates.map((d) => { const c = cell(p.id, d); return { date: d, plan: c.plan, leave: c.leave } }) }))} />
    </>
  )
}
