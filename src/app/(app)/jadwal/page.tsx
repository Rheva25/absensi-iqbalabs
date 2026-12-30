import type { Metadata } from 'next'
import { StepNav } from '@/components/month-nav'
import { cx, PageHeader } from '@/components/ui'
import { LEAVE_TYPES } from '@/domain/leave'
import { shiftHours, SHIFTS } from '@/domain/shifts'
import { addDays, addMonths, dayName, eachDate, monthEnd, monthName, monthStart, shortDate, startOfWeek, wibDate } from '@/domain/time'
import { loadDays, type DayCell } from '@/server/planner'
import { pickMonth } from '@/server/services/monitor'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Jadwal saya' }

const text = (c: DayCell) =>
  c.leave && c.plan.kind === 'work' ? { title: LEAVE_TYPES[c.leave], sub: '', tone: 'bg-leave-soft text-leave' }
  : c.plan.kind === 'work' ? { title: SHIFTS[c.plan.shift].name, sub: shiftHours(c.plan.shift), tone: 'bg-accent-soft text-accent' }
  : c.plan.kind === 'holiday' ? { title: c.plan.name, sub: '', tone: 'bg-bad-soft text-bad' }
  : null

export default async function Jadwal({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const ctx = await requirePage()
  const today = wibDate(ctx.now), current = today.slice(0, 7)
  const month = pickMonth((await searchParams).bulan, ctx.now)
  const first = monthStart(month), last = monthEnd(month)
  const from = startOfWeek(first), to = addDays(startOfWeek(last), 6)
  const cell = await loadDays(ctx.db, ctx.room, [ctx.me], from, to, ctx.now)
  const days = eachDate(from, to).map((d) => cell(ctx.me.id, d))
  const inMonth = days.filter((c) => c.date >= first && c.date <= last)
  const past = month === current ? inMonth.filter((c) => c.date < today) : []
  const link = (m: string) => `/jadwal?bulan=${m}`
  return (
    <>
      <PageHeader title="Jadwal saya" note={`${inMonth.filter((c) => c.plan.kind === 'work').length} hari kerja bulan ini`}>
        <StepNav label={monthName(month)} prev={month > addMonths(current, -3) ? link(addMonths(month, -1)) : null} next={month < addMonths(current, 12) ? link(addMonths(month, 1)) : null} prevLabel="Bulan sebelumnya" nextLabel="Bulan berikutnya" />
      </PageHeader>

      <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
        <div className="grid grid-cols-7 border-b border-line text-sm font-semibold text-muted">{days.slice(0, 7).map((c) => <div key={c.date} className="px-3 py-2.5">{dayName(c.date)}</div>)}</div>
        <div className="grid grid-cols-7">
          {days.map((c, i) => {
            const t = text(c), out = c.date < first || c.date > last
            return (
              <div key={c.date} className={cx('min-h-26 border-line p-2', i % 7 !== 6 && 'border-r', i < days.length - 7 && 'border-b', out && 'bg-sunken')}>
                <span className={cx('tabular inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold', c.date === today ? 'bg-accent text-accent-ink' : out && 'text-muted')}>{Number(c.date.slice(8))}</span>
                {t && !out && <div className={cx('mt-1 rounded-md px-2 py-1 text-xs font-semibold leading-snug', t.tone)}><span className="line-clamp-3">{t.title}</span>{t.sub && <span className="tabular block font-medium">{t.sub}</span>}</div>}
              </div>
            )
          })}
        </div>
      </div>

      <div className="md:hidden">
        {past.length > 0 && (
          <details className="mb-3">
            <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Tampilkan {past.length} hari yang sudah lewat</summary>
            <DayRows days={past} today={today} />
          </details>
        )}
        <DayRows days={inMonth.filter((c) => !past.includes(c))} today={today} />
      </div>
    </>
  )
}

function DayRows({ days, today }: { days: DayCell[]; today: string }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {days.map((c) => {
        const t = text(c)
        return (
          <li key={c.date} aria-current={c.date === today ? 'date' : undefined} className={cx('flex min-h-13 items-center gap-3 px-4 py-2', c.date === today && 'bg-accent-soft')}>
            <span className="w-24 shrink-0 text-sm"><span className="font-semibold">{shortDate(c.date)}</span><span className="block text-muted">{dayName(c.date)}</span></span>
            {t ? <span className="text-sm"><span className={cx('font-semibold', c.plan.kind === 'holiday' && 'text-bad', c.leave && c.plan.kind === 'work' && 'text-leave')}>{t.title}</span>{t.sub && <span className="tabular block text-muted">{t.sub}</span>}</span> : <span className="text-sm text-muted">Tidak ada jadwal</span>}
          </li>
        )
      })}
    </ul>
  )
}
