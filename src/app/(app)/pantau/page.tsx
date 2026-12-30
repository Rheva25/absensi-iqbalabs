import { ArrowRight, ShieldAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { FilterSelect } from '@/components/filter'
import { GarisHari, RowAxis } from '@/components/garis-hari'
import { DayBadge, ReviewBadge } from '@/components/status'
import { TrendChart } from '@/components/trend-chart'
import { Avatar, Empty, PageHeader, Panel } from '@/components/ui'
import { DEPARTMENTS } from '@/domain/departments'
import type { DayStatus } from '@/domain/attendance'
import { shiftHours, SHIFTS } from '@/domain/shifts'
import { longDate, shortDate, timeOf } from '@/domain/time'
import { dashboard, pendingReviews, type TeamRow } from '@/server/services/monitor'
import { inbox, requestTitle } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Pantau' }

const ORDER: DayStatus[] = ['alpa', 'tidak_lengkap', 'terlambat', 'belum', 'pulang_cepat', 'hadir', 'sakit', 'izin', 'cuti', 'libur', 'off']

export default async function Pantau({ searchParams }: { searchParams: Promise<{ departemen?: string }> }) {
  const ctx = await requirePage('atasan', 'hr')
  const wanted = (await searchParams).departemen
  const department = ctx.me.role === 'hr' && wanted && wanted in DEPARTMENTS ? wanted : ''
  const [{ today, rows, trend }, pending, reviews] = await Promise.all([dashboard(ctx, department || null), inbox(ctx), pendingReviews(ctx)])
  const is = (...s: DayStatus[]) => rows.filter((r) => s.includes(r.cell.result.status)).length
  const working = rows.filter((r) => !['libur', 'off'].includes(r.cell.result.status))
  const idle = rows.filter((r) => ['libur', 'off'].includes(r.cell.result.status))
  working.sort((a, b) => ORDER.indexOf(a.cell.result.status) - ORDER.indexOf(b.cell.result.status) || a.person.name.localeCompare(b.person.name))
  const todo = [
    ...pending.map((p) => ({ key: p.row.id, name: p.person.name, text: `${requestTitle(p.row)}, ${shortDate(p.row.startDate)}` })),
    ...reviews.map((r) => ({ key: r.person.id + r.row.workDate, name: r.person.name, text: `Tinjau absen ${r.row.outside ? 'di luar kantor' : 'offline'}, ${shortDate(r.row.workDate)}` })),
  ]
  return (
    <>
      <PageHeader title={ctx.me.role === 'hr' ? 'Pantau perusahaan' : 'Pantau tim'} note={longDate(today)}>
        {ctx.me.role === 'hr' && <FilterSelect name="departemen" label="Departemen" value={department} options={[{ value: '', label: 'Semua departemen' }, ...Object.entries(DEPARTMENTS).map(([value, label]) => ({ value, label }))]} />}
      </PageHeader>

      {todo.length > 0 && (
        <Panel className="mb-8" title={`${todo.length} hal perlu ditindaklanjuti`} action={<Link href="/persetujuan" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent">Buka persetujuan<ArrowRight aria-hidden className="size-4" /></Link>}>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3">
            {todo.slice(0, 6).map((t) => <li key={t.key} className="flex items-center gap-3 px-4 py-2.5 sm:px-5"><ShieldAlert aria-hidden className="size-4 shrink-0 text-warn" /><span className="min-w-0 text-sm"><span className="block truncate font-semibold">{t.name}</span><span className="block truncate text-muted">{t.text}</span></span></li>)}
          </ul>
        </Panel>
      )}

      <dl className="mb-6 grid grid-cols-3 gap-x-4 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
        {([['Sudah masuk', is('hadir', 'terlambat', 'pulang_cepat', 'tidak_lengkap')], ['Terlambat', rows.filter((r) => r.cell.result.lateMin > 0).length], ['Belum absen', is('belum')], ['Cuti, sakit, izin', is('cuti', 'sakit', 'izin')], ['Alpa', is('alpa')], ['Tanpa jadwal', idle.length]] as const).map(([k, v]) => (
          <div key={k}><dd className="tabular text-3xl font-extrabold">{v}</dd><dt className="text-sm text-muted">{k}</dt></div>
        ))}
      </dl>

      <Panel title="Garis hari tim">
        {working.length ? (
          <>
            <div className="hidden grid-cols-[14rem_1fr_11rem] gap-x-5 border-b border-line px-5 pb-1 pt-3 lg:grid"><span /><RowAxis /></div>
            <ul className="divide-y divide-line">{working.map((r) => <Row key={r.person.id} row={r} date={today} now={ctx.now} />)}</ul>
          </>
        ) : <Empty title="Tidak ada yang dijadwalkan hari ini">Hari ini libur atau akhir pekan untuk seluruh tim.</Empty>}
        {idle.length > 0 && working.length > 0 && <p className="border-t border-line px-4 py-3 text-sm text-muted sm:px-5">Tanpa jadwal hari ini: {idle.map((r) => r.person.name).join(', ')}.</p>}
      </Panel>

      <Panel title="Kehadiran 30 hari terakhir" className="mt-8"><div className="p-4 sm:p-5"><TrendChart points={trend} /></div></Panel>
    </>
  )
}

function Row({ row: { person, cell }, date, now }: { row: TeamRow; date: string; now: number }) {
  return (
    <li>
      <Link href={`/riwayat/${person.id}/${date}`} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 px-4 py-2.5 transition-colors duration-150 hover:bg-sunken sm:px-5 lg:grid-cols-[14rem_1fr_11rem]">
        <span className="flex min-w-0 items-center gap-3"><Avatar name={person.name} /><span className="min-w-0 text-sm leading-tight"><span className="block truncate font-semibold">{person.name}</span><span className="tabular block truncate text-muted">{cell.record?.checkIn ? `${timeOf(cell.record.checkIn)}–${cell.record.checkOut ? timeOf(cell.record.checkOut) : '…'}` : cell.plan.kind === 'work' ? `${SHIFTS[cell.plan.shift].name} ${shiftHours(cell.plan.shift)}` : ''}</span></span></span>
        <span className="order-3 col-span-2 lg:order-none lg:col-span-1"><GarisHari {...cell} now={now} /></span>
        <span className="flex flex-wrap items-center justify-end gap-1.5 lg:justify-start"><DayBadge result={cell.result} />{cell.record && <ReviewBadge review={cell.record.review} />}</span>
      </Link>
    </li>
  )
}
