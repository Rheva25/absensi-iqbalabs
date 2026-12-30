import { asc, and, eq, gte } from 'drizzle-orm'
import type { Metadata } from 'next'
import Link from 'next/link'
import { GarisHari } from '@/components/garis-hari'
import { DayBadge, RequestBadge } from '@/components/status'
import { LinkButton, Panel } from '@/components/ui'
import { shiftHours, SHIFTS } from '@/domain/shifts'
import { addDays, dateRange, dayName, daysBetween, eachDate, longDate, shortDate, wibDate, yearOf } from '@/domain/time'
import { AbsenPanel } from '@/features/absen/panel'
import { loadDays } from '@/server/planner'
import { holidays } from '@/server/schema'
import { currentDay } from '@/server/services/attendance'
import { leaveBalance, myRequests, requestTitle } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Beranda' }

export default async function Beranda() {
  const ctx = await requirePage()
  const { room, me, now, db } = ctx
  const today = wibDate(now)
  const [day, cell, balance, nextHoliday, mine] = await Promise.all([
    currentDay(ctx),
    loadDays(db, room, [me], addDays(today, -7), addDays(today, 3), now),
    leaveBalance(db, me, yearOf(today)),
    db.select().from(holidays).where(and(eq(holidays.roomId, room.id), gte(holidays.date, today))).orderBy(asc(holidays.date)).limit(1),
    myRequests(ctx, 3),
  ])
  const past = eachDate(addDays(today, -7), addDays(today, -1)).map((d) => cell(me.id, d)).filter((c) => !['off'].includes(c.result.status)).reverse().slice(0, 5)
  const ahead = eachDate(addDays(today, 1), addDays(today, 3)).map((d) => cell(me.id, d))
  const holiday = nextHoliday[0]
  const until = holiday ? daysBetween(today, holiday.date) : 0
  const r = day.record
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12">
      <h1 className="sr-only">Beranda {me.name}</h1>
      <div className="space-y-8">
        <AbsenPanel
          date={day.date} plan={day.plan} leave={day.leave} toleranceMin={r?.toleranceMin ?? room.toleranceMin} serverNow={now}
          record={r && { checkIn: r.checkIn, breakStart: r.breakStart, breakEnd: r.breakEnd, checkOut: r.checkOut }}
          office={{ name: room.officeName, lat: room.officeLat, lng: room.officeLng, radiusM: room.radiusM }}
        />
        <Panel title="Hari terakhir" action={<Link href="/riwayat" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Lihat riwayat</Link>}>
          <ul className="divide-y divide-line">
            {past.map((c) => (
              <li key={c.date} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[8.5rem_1fr_auto] sm:px-5">
                <span className="text-sm font-semibold">{dayName(c.date)}, {shortDate(c.date)}</span>
                <span className="order-last col-span-2 sm:order-none sm:col-span-1"><GarisHari {...c} now={now} /></span>
                <span className="justify-self-end"><DayBadge result={c.result} /></span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <aside className="space-y-8">
        <section>
          <h2 className="text-base font-semibold">Cuti tahunan {yearOf(today)}</h2>
          <p className="mt-2 flex items-baseline gap-2"><span className="tabular text-4xl font-extrabold">{balance.remaining}</span><span className="text-muted">dari {balance.quota} hari tersisa</span></p>
          <p className="mt-1 text-sm text-muted">{balance.used} terpakai{balance.reserved ? `, ${balance.reserved} dicadangkan` : ''}</p>
          <LinkButton href="/pengajuan/baru" variant="secondary" className="mt-3 w-full">Ajukan cuti atau izin</LinkButton>
        </section>
        {holiday && (
          <section>
            <h2 className="text-base font-semibold">Libur berikutnya</h2>
            <p className="mt-1 font-medium">{holiday.name}</p>
            <p className="text-sm text-muted">{longDate(holiday.date)}{until === 0 ? ' (hari ini)' : until === 1 ? ' (besok)' : `, ${until} hari lagi`}</p>
          </section>
        )}
        <section>
          <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Jadwal berikutnya</h2><Link href="/jadwal" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Kalender</Link></div>
          <ul className="divide-y divide-line text-sm">
            {ahead.map((c) => (
              <li key={c.date} className="flex justify-between gap-3 py-2.5">
                <span>{dayName(c.date)}, {shortDate(c.date)}</span>
                <span className="text-right font-semibold">{c.leave && c.plan.kind === 'work' ? 'Cuti' : c.plan.kind === 'work' ? `${SHIFTS[c.plan.shift].name} ${shiftHours(c.plan.shift)}` : c.plan.kind === 'holiday' ? 'Libur' : 'Tidak ada jadwal'}</span>
              </li>
            ))}
          </ul>
        </section>
        {mine.length > 0 && (
          <section>
            <h2 className="mb-1 text-base font-semibold">Pengajuan terakhir</h2>
            <ul className="divide-y divide-line text-sm">
              {mine.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><span><span className="block font-semibold">{requestTitle(m)}</span><span className="text-muted">{dateRange(m.startDate, m.endDate)}</span></span><RequestBadge status={m.status} /></li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  )
}
