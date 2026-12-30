import type { Metadata } from 'next'
import Link from 'next/link'
import { StepNav } from '@/components/month-nav'
import { DayList } from '@/components/day-list'
import { Empty, LinkButton, PageHeader } from '@/components/ui'
import { addMonths, duration, eachDate, monthEnd, monthName, monthStart, wibDate } from '@/domain/time'
import { workedMinutes } from '@/domain/attendance'
import { loadDays } from '@/server/planner'
import { availableMonths, pickMonth } from '@/server/services/monitor'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Riwayat' }

export default async function Riwayat({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const ctx = await requirePage()
  const { me, now } = ctx
  const today = wibDate(now), months = availableMonths(now)
  const month = pickMonth((await searchParams).bulan, now)
  const start = monthStart(month), end = monthEnd(month) < today ? monthEnd(month) : today
  const cell = start <= today ? await loadDays(ctx.db, ctx.room, [me], start, end, now) : null
  const days = cell ? eachDate(start, end).map((d) => cell(me.id, d)).filter((c) => c.result.status !== 'off').reverse() : []
  const count = (...s: string[]) => days.filter((c) => s.includes(c.result.status)).length
  const lateMin = days.reduce((n, c) => n + c.result.lateMin, 0)
  const worked = days.reduce((n, c) => n + (c.record ? workedMinutes(c.record) : 0), 0)
  const link = (m: string) => `/riwayat?bulan=${m}`
  return (
    <>
      <PageHeader title="Riwayat absen"><StepNav label={monthName(month)} prev={month > months.at(-1)! ? link(addMonths(month, -1)) : null} next={month < months[0]! ? link(addMonths(month, 1)) : null} prevLabel="Bulan sebelumnya" nextLabel="Bulan berikutnya" /></PageHeader>
      <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-4">
        {([['Jam kerja', duration(worked)], ['Terlambat', `${days.filter((c) => c.result.lateMin).length} kali, ${duration(lateMin)}`], ['Cuti, sakit, izin', `${count('cuti', 'sakit', 'izin')} hari`], ['Alpa', `${count('alpa')} hari`]] as const).map(([k, v]) => (
          <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="tabular text-lg font-bold">{v}</dd></div>
        ))}
      </dl>
      <div className="rounded-xl border border-line bg-surface">
        {days.length ? <DayList days={days} now={now} hrefFor={(d) => `/riwayat/${me.id}/${d}`} /> : <Empty title="Belum ada catatan pada bulan ini"><Link href="/beranda" className="font-semibold text-accent">Buka beranda untuk absen</Link></Empty>}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">Ada jam yang keliru atau lupa absen?</p><LinkButton href="/pengajuan/baru?jenis=koreksi" variant="secondary">Ajukan koreksi</LinkButton></div>
    </>
  )
}
