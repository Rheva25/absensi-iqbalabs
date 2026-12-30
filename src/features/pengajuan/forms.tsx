'use client'
import { CalendarCheck2, Users } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { previewLeaveAction, submitCorrectionAction, submitLeaveAction, submitOvertimeAction } from '@/app/actions'
import { Button, Field, Notice } from '@/components/ui'
import { LEAVE_TYPES } from '@/domain/leave'
import { useApp } from '../offline/provider'
import { useAction } from '../use-action'

function FormShell({ children, pending, error, onSubmit, submit }: { children: ReactNode; pending: boolean; error: string | null; onSubmit: (form: FormData) => void; submit: string }) {
  const { online } = useApp()
  const handle = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }
  return (
    <form onSubmit={handle} className="space-y-5">
      {children}
      {error && <div role="alert"><Notice tone="bad">{error}</Notice></div>}
      {!online && <Notice tone="warn">Pengajuan perlu koneksi internet karena saldo dan jadwal diperiksa di server.</Notice>}
      <Button type="submit" className="min-h-12 w-full text-base sm:w-auto sm:px-8" disabled={pending || !online}>{pending ? 'Mengirim…' : submit}</Button>
    </form>
  )
}
const value = (form: FormData, key: string) => String(form.get(key) ?? '')

type Preview = Awaited<ReturnType<typeof previewLeaveAction>>
export function LeaveForm({ today }: { today: string }) {
  const router = useRouter()
  const { run, pending, error } = useAction()
  const [type, setType] = useState('tahunan')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [preview, setPreview] = useState<Preview>(null)

  useEffect(() => {
    setPreview(null)
    if (!start || !end || end < start) return
    let current = true
    const timer = setTimeout(() => void previewLeaveAction(type, start, end).then((p) => current && setPreview(p)).catch(() => {}), 250)
    return () => { current = false; clearTimeout(timer) }
  }, [type, start, end])

  const needsFile = type === 'sakit' && (preview?.days ?? 0) > 1
  const min = type === 'tahunan' || type === 'tanpa_upah' ? today : undefined
  return (
    <FormShell submit="Kirim pengajuan" pending={pending} error={error?.message ?? null} onSubmit={(form) => run(() => submitLeaveAction(form), () => router.push('/pengajuan'))}>
      <Field label="Jenis" htmlFor="type">
        <select id="type" name="type" className="control" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(LEAVE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Mulai" htmlFor="start"><input id="start" name="start" type="date" required className="control" min={min} value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value) }} /></Field>
        <Field label="Selesai" htmlFor="end"><input id="end" name="end" type="date" required className="control" min={start || min} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <div aria-live="polite" className="space-y-2.5 empty:hidden">
        {preview && (
          <Notice tone={preview.days ? 'accent' : 'warn'} icon={<CalendarCheck2 aria-hidden />}>
            <p className="font-semibold">{preview.days ? `${preview.days} hari kerja` : 'Tidak ada hari kerja pada rentang ini'}{preview.skipped > 0 && preview.days > 0 && <span className="font-normal">, {preview.skipped} hari libur tidak dihitung</span>}</p>
            {preview.balances.filter((b) => b.need > 0).map((b) => <p key={b.year}>Saldo {b.year}: {b.remaining} hari, {b.remaining >= b.need ? `menjadi ${b.remaining - b.need} setelah pengajuan ini` : `kurang ${b.need - b.remaining} hari`}</p>)}
            {!preview.balances.length && preview.days > 0 && <p>Tidak memotong saldo cuti tahunan.</p>}
          </Notice>
        )}
        {!!preview?.colleagues.length && <Notice tone="warn" icon={<Users aria-hidden />}><p className="font-semibold">Rekan satu departemen yang juga tidak masuk:</p><ul>{preview.colleagues.map((c) => <li key={c.name + c.range}>{c.name}, {c.range}{c.pending && ' (menunggu persetujuan)'}</li>)}</ul></Notice>}
      </div>
      <Field label="Alasan" htmlFor="reason"><textarea id="reason" name="reason" required rows={3} maxLength={500} className="control" /></Field>
      <Field label={needsFile ? 'Lampiran surat dokter' : 'Lampiran (opsional)'} htmlFor="attachment" hint="JPG, PNG, atau PDF, maksimal 1 MB. Untuk demo, jangan unggah dokumen asli.">
        <input id="attachment" name="attachment" type="file" required={needsFile} accept="image/jpeg,image/png,application/pdf" className="control file:mr-3 file:rounded-md file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-accent" />
      </Field>
    </FormShell>
  )
}

export function CorrectionForm({ today, date, current, checkIn, checkOut }: { today: string; date: string; current: string; checkIn: string; checkOut: string }) {
  const router = useRouter()
  const { run, pending, error } = useAction()
  return (
    <FormShell submit="Kirim koreksi" pending={pending} error={error?.message ?? null}
      onSubmit={(f) => run(() => submitCorrectionAction({ date: value(f, 'date'), checkIn: value(f, 'checkIn'), checkOut: value(f, 'checkOut'), reason: value(f, 'reason') }), () => router.push('/pengajuan'))}>
      <Field label="Tanggal kerja" htmlFor="date" hint={current}>
        <input id="date" name="date" type="date" required max={today} defaultValue={date} className="control" onChange={(e) => e.target.value && router.replace(`/pengajuan/baru?jenis=koreksi&tanggal=${e.target.value}`)} />
      </Field>
      <div className="grid grid-cols-2 gap-5">
        <Field label="Jam masuk sebenarnya" htmlFor="checkIn"><input id="checkIn" name="checkIn" type="time" required defaultValue={checkIn} className="control" /></Field>
        <Field label="Jam pulang sebenarnya" htmlFor="checkOut"><input id="checkOut" name="checkOut" type="time" required defaultValue={checkOut} className="control" /></Field>
      </div>
      <Field label="Alasan" htmlFor="reason" hint="Catatan asli tetap disimpan dan bisa dilihat atasan."><textarea id="reason" name="reason" required rows={3} maxLength={500} className="control" /></Field>
    </FormShell>
  )
}

export function OvertimeForm({ today }: { today: string }) {
  const router = useRouter()
  const { run, pending, error } = useAction()
  return (
    <FormShell submit="Kirim pengajuan" pending={pending} error={error?.message ?? null}
      onSubmit={(f) => run(() => submitOvertimeAction({ date: value(f, 'date'), start: value(f, 'start'), end: value(f, 'end'), reason: value(f, 'reason') }), () => router.push('/pengajuan'))}>
      <Field label="Tanggal" htmlFor="date"><input id="date" name="date" type="date" required defaultValue={today} className="control" /></Field>
      <div className="grid grid-cols-2 gap-5">
        <Field label="Mulai" htmlFor="start"><input id="start" name="start" type="time" required className="control" /></Field>
        <Field label="Selesai" htmlFor="end"><input id="end" name="end" type="time" required className="control" /></Field>
      </div>
      <p className="text-sm text-muted">Paling lama 4 jam pada hari kerja dan tidak bertumpuk dengan jam shift.</p>
      <Field label="Alasan" htmlFor="reason"><textarea id="reason" name="reason" required rows={3} maxLength={500} className="control" /></Field>
    </FormShell>
  )
}
