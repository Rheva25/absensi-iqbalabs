import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { cx } from '@/components/ui'
import { addDays, isDate, timeOf, wibDate } from '@/domain/time'
import { CorrectionForm, LeaveForm, OvertimeForm } from '@/features/pengajuan/forms'
import { SHIFTS } from '@/domain/shifts'
import { loadDays } from '@/server/planner'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Buat pengajuan' }
const TABS = [['cuti', 'Cuti & izin'], ['koreksi', 'Koreksi absen'], ['lembur', 'Lembur']] as const

export default async function Baru({ searchParams }: { searchParams: Promise<{ jenis?: string; tanggal?: string }> }) {
  const ctx = await requirePage()
  const { jenis, tanggal } = await searchParams
  const tab = TABS.find(([k]) => k === jenis)?.[0] ?? 'cuti'
  const today = wibDate(ctx.now)
  const date = tanggal && isDate(tanggal) && tanggal <= today ? tanggal : addDays(today, -1)
  const cell = tab === 'koreksi' ? (await loadDays(ctx.db, ctx.room, [ctx.me], date, date, ctx.now))(ctx.me.id, date) : null
  const hhmm = (t: string) => t.replace('.', ':')
  const shift = cell?.plan.kind === 'work' ? SHIFTS[cell.plan.shift] : null
  const minutes = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return (
    <div className="max-w-xl">
      <Link href="/pengajuan" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent"><ArrowLeft aria-hidden className="size-4" />Pengajuan</Link>
      <h1 className="mb-5 text-2xl font-bold">Buat pengajuan</h1>
      <nav aria-label="Jenis pengajuan" className="mb-6 flex gap-1 rounded-lg bg-line/60 p-1">
        {TABS.map(([key, label]) => <Link key={key} href={`/pengajuan/baru?jenis=${key}`} replace aria-current={tab === key ? 'page' : undefined} className={cx('flex min-h-11 flex-1 items-center justify-center rounded-md px-2 text-center text-sm font-semibold transition-colors duration-150', tab === key ? 'bg-surface text-ink' : 'text-muted hover:text-ink')}>{label}</Link>)}
      </nav>
      {tab === 'cuti' && <LeaveForm today={today} />}
      {tab === 'koreksi' && <CorrectionForm key={date} today={today} date={date} current={cell?.record?.checkIn ? `Tercatat: masuk ${timeOf(cell.record.checkIn)}, pulang ${cell.record.checkOut ? timeOf(cell.record.checkOut) : 'belum ada'}.` : 'Belum ada absen pada tanggal ini.'}
        checkIn={cell?.record?.checkIn ? hhmm(timeOf(cell.record.checkIn)) : shift ? minutes(shift.start) : ''} checkOut={cell?.record?.checkOut ? hhmm(timeOf(cell.record.checkOut)) : shift ? minutes(shift.end) : ''} />}
      {tab === 'lembur' && <OvertimeForm today={today} />}
    </div>
  )
}
