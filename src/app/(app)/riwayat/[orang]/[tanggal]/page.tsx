import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RecordFlags } from '@/components/day-list'
import { GarisHari } from '@/components/garis-hari'
import { DayBadge, ReviewBadge } from '@/components/status'
import { LinkButton, Notice, Panel } from '@/components/ui'
import { EVENT_LABEL, workedMinutes } from '@/domain/attendance'
import { shiftHours, SHIFTS } from '@/domain/shifts'
import { daysBetween, duration, longDate, timeOf, wibDate } from '@/domain/time'
import { ReviewForm } from '@/features/review-form'
import { dayEvents } from '@/server/services/attendance'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Rincian hari' }

const PLACE = { gps: 'GPS asli', sim_kantor: 'simulasi di kantor', sim_luar: 'simulasi di luar kantor', none: 'tanpa lokasi' }

export default async function Rincian({ params }: { params: Promise<{ orang: string; tanggal: string }> }) {
  const ctx = await requirePage()
  const { orang, tanggal } = await params
  const day = await dayEvents(ctx, orang, tanggal)
  if (!day) notFound()
  const { person, cell, events } = day
  const { record: r, plan } = cell
  const own = person.id === ctx.me.id
  const age = daysBetween(tanggal, wibDate(ctx.now))
  const time = (t: number | null | undefined) => (t ? timeOf(t) : '–')
  return (
    <div className="max-w-3xl">
      <Link href={own ? `/riwayat?bulan=${tanggal.slice(0, 7)}` : '/pantau'} className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent"><ArrowLeft aria-hidden className="size-4" />{own ? 'Riwayat absen' : 'Pantau'}</Link>
      <h1 className="text-2xl font-bold">{longDate(tanggal)}</h1>
      <p className="mt-1 text-muted">{!own && `${person.name}, ${person.position}. `}{plan.kind === 'work' ? `Shift ${SHIFTS[plan.shift].name} ${shiftHours(plan.shift)}` : plan.kind === 'holiday' ? plan.name : 'Tidak ada jadwal'}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2"><DayBadge result={cell.result} />{r && <ReviewBadge review={r.review} />}<RecordFlags record={r} /></div>
      <div className="my-6"><GarisHari size="penuh" {...cell} now={ctx.now} /></div>
      {r && (
        <dl className="tabular mb-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
          {([['Masuk', time(r.checkIn)], ['Istirahat', time(r.breakStart)], ['Kembali', time(r.breakEnd)], ['Pulang', time(r.checkOut)], ['Jam kerja', r.checkOut ? duration(workedMinutes(r)) : '–']] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
        </dl>
      )}
      <div className="space-y-4">
        {r?.corrected && <Notice>Jam sudah dikoreksi. Catatan asli: masuk {time(r.origCheckIn)}, pulang {time(r.origCheckOut)}.</Notice>}
        {r?.reason && <Notice tone="plain">Alasan: {r.reason}</Notice>}
        {r?.reviewNote && <Notice tone={r.review === 'invalid' ? 'bad' : 'good'}>Catatan peninjau: {r.reviewNote}</Notice>}
        {r?.review === 'pending' && !own && <ReviewForm employeeId={person.id} date={tanggal} />}
        {events.length > 0 && (
          <Panel title="Catatan absen">
            <ul className="divide-y divide-line">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-start gap-4 px-4 py-3 sm:px-5">
                  <span className="tabular w-14 font-bold">{timeOf(e.at)}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold">{EVENT_LABEL[e.type]}</span>
                    {(e.type === 'in' || e.type === 'out') && <span className="block text-muted">{e.distanceM === null ? 'Lokasi tidak tersedia' : `${e.distanceM.toLocaleString('id-ID')} meter dari kantor`} ({PLACE[e.locationMode]})</span>}
                    {e.offline && <span className="block text-muted">Jam perangkat. Diterima server pukul {timeOf(e.receivedAt)}.</span>}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {e.photoId && <img src={`/api/file/${e.photoId}`} alt={`Selfie ${EVENT_LABEL[e.type].toLowerCase()}`} width={96} height={72} className="h-18 w-24 rounded-lg object-cover" />}
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {own && plan.kind === 'work' && age >= 0 && age <= 30 && (age > 0 || r?.checkOut) && <LinkButton href={`/pengajuan/baru?jenis=koreksi&tanggal=${tanggal}`} variant="secondary">Ajukan koreksi jam</LinkButton>}
      </div>
    </div>
  )
}
