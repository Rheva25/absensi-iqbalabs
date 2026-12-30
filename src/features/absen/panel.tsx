'use client'
import { CloudUpload, Coffee, LogIn, LogOut, MapPin, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { GarisHari } from '@/components/garis-hari'
import { DayBadge } from '@/components/status'
import { Button, Notice } from '@/components/ui'
import { dayStatus, EVENT_LABEL, workedMinutes, type AttendanceRecord, type EventType } from '@/domain/attendance'
import type { LeaveType } from '@/domain/leave'
import type { DayPlan } from '@/domain/schedule'
import { shiftHours, SHIFTS } from '@/domain/shifts'
import { duration, HOUR, longDate, timeOf, wibDate } from '@/domain/time'
import { useApp } from '../offline/provider'
import { sendEvent, withQueued, type QueuedEvent } from '../offline/queue'
import { GateDialog, type GateInput } from './gate-dialog'

export type Office = { name: string; lat: number; lng: number; radiusM: number }
type Props = { date: string; plan: DayPlan; record: AttendanceRecord | null; leave: LeaveType | null; toleranceMin: number; serverNow: number; office: Office }

export function AbsenPanel({ date, plan, record: saved, leave, toleranceMin, serverNow, office }: Props) {
  const router = useRouter()
  const { queue, roomId, employeeId, enqueue, dismiss, flush, toast, online } = useApp()
  const [now, setNow] = useState(serverNow)
  const [gate, setGate] = useState<'in' | 'out' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const attempt = useRef<string | null>(null)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [])
  // Berganti hari atau shift: minta data terbaru dari server.
  const today = wibDate(now)
  const loadedDay = wibDate(serverNow)
  useEffect(() => { if (today !== loadedDay && online) router.refresh() }, [today, loadedDay, online, router])

  const mine = queue.filter((e) => e.employeeId === employeeId)
  const waiting = mine.filter((e) => e.state === 'menunggu')
  const rejected = mine.filter((e) => e.state === 'ditolak')
  const record = withQueued(saved, waiting)
  const result = dayStatus({ date, plan, record, leave, now, toleranceMin })
  const onBreak = !!record?.breakStart && !record.breakEnd

  const send = async (type: EventType, input: GateInput) => {
    if (busy) return
    setBusy(true); setError(null)
    // ID tetap sama bila pengguna mencoba lagi, supaya tidak tercatat dua kali.
    const id = (attempt.current ??= crypto.randomUUID())
    const event = { id, roomId, employeeId, type, at: Date.now(), ...input }
    const done = () => { attempt.current = null; setGate(null) }
    const store = async (item: QueuedEvent) => {
      await enqueue(item); done()
      toast('Absen tersimpan di perangkat dan akan dikirim saat koneksi kembali.')
    }
    try {
      if (!navigator.onLine || waiting.length) { await store({ ...event, state: 'menunggu' }); void flush(); return }
      const sent = await sendEvent(event, false)
      if (sent.kind === 'ok') { done(); toast(`${EVENT_LABEL[type]} tercatat pukul ${timeOf(Date.now())}.`); router.refresh() }
      else if (sent.kind === 'gagal') await store({ ...event, state: 'menunggu' })
      else { attempt.current = null; setError(sent) }
    } catch {
      setError({ message: 'Absen belum tersimpan. Penyimpanan perangkat tidak tersedia.' })
    } finally {
      setBusy(false)
    }
  }
  const quick = (type: EventType) => void send(type, { locationMode: 'none' })

  const canCheckIn = plan.kind === 'work' && !record?.checkIn && !leave && result.status === 'belum'
  return (
    <section aria-label="Absen hari ini">
      <p className="text-sm font-medium text-muted">{longDate(date)}{date !== today && ' (shift malam)'}</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <p className="tabular text-6xl font-extrabold leading-none tracking-tight sm:text-7xl"><time suppressHydrationWarning>{timeOf(now)}</time></p>
        <div className="flex flex-wrap items-center gap-2 pb-1"><DayBadge result={result} /></div>
      </div>
      <p className="mt-3 font-medium">
        {plan.kind === 'work' ? `Shift ${SHIFTS[plan.shift].name}, ${shiftHours(plan.shift)}${plan.onHoliday ? ' (piket libur)' : ''}` : plan.kind === 'holiday' ? plan.name : 'Tidak ada jadwal kerja hari ini'}
      </p>

      <div className="mt-6"><GarisHari size="penuh" date={date} plan={plan} record={record} result={result} now={now} /></div>

      {record?.checkIn && (
        <dl className="tabular mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          {([['Masuk', record.checkIn], ['Istirahat', record.breakStart], ['Kembali', record.breakEnd], ['Pulang', record.checkOut]] as const).map(([label, value]) => (
            <div key={label}><dt className="text-muted">{label}</dt><dd className="text-lg font-bold">{value ? timeOf(value) : '–'}</dd></div>
          ))}
        </dl>
      )}

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        {canCheckIn && <Button className="min-h-14 flex-1 text-base sm:max-w-sm" onClick={() => { setError(null); setGate('in') }}><LogIn aria-hidden className="size-5" />Absen masuk</Button>}
        {record?.checkIn && !record.checkOut && result.status !== 'tidak_lengkap' && (onBreak
          ? <Button className="min-h-14 flex-1 text-base sm:max-w-sm" disabled={busy} onClick={() => quick('break_end')}><Coffee aria-hidden className="size-5" />Selesai istirahat</Button>
          : <>
              <Button className="min-h-14 flex-1 text-base sm:max-w-sm" onClick={() => { setError(null); setGate('out') }}><LogOut aria-hidden className="size-5" />Absen pulang</Button>
              {!record.breakStart && <Button variant="secondary" className="min-h-14 px-6 text-base" disabled={busy} onClick={() => quick('break_start')}><Coffee aria-hidden className="size-5" />Mulai istirahat</Button>}
            </>)}
      </div>

      <div className="mt-4 space-y-2.5">
        {record?.checkOut && <Notice tone="good">Absen hari ini selesai. Total kerja {duration(workedMinutes(record))}.</Notice>}
        {result.status === 'belum' && canCheckIn && now < serverNow + 24 * HOUR && plan.kind === 'work' && <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin aria-hidden className="size-4" />{office.name}, radius {office.radiusM} meter</p>}
        {result.status === 'alpa' && <Notice tone="bad">Shift sudah berakhir tanpa absen. Bila Anda sebenarnya bekerja, ajukan koreksi absen.</Notice>}
        {error && !gate && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
        {waiting.map((e) => <Notice key={e.id} tone="warn" icon={<CloudUpload aria-hidden />}>{EVENT_LABEL[e.type]} pukul {timeOf(e.at)} menunggu dikirim.</Notice>)}
        {rejected.map((e) => (
          <Notice key={e.id} tone="bad" icon={<X aria-hidden />}>
            {EVENT_LABEL[e.type]} pukul {timeOf(e.at)} ditolak: {e.message}
            <button type="button" className="ml-2 min-h-8 font-bold underline underline-offset-2" onClick={() => void dismiss(e.id)}>Hapus catatan ini</button>
          </Notice>
        ))}
      </div>

      <GateDialog type={gate} office={office} busy={busy} error={error} onClose={() => { setGate(null); setError(null); attempt.current = null }} onSubmit={(input) => gate && void send(gate, input)} />
    </section>
  )
}
