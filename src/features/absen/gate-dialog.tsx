'use client'
import { Building2, Camera, LocateFixed, Navigation, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Dialog } from '@/components/dialog'
import { Button, cx, Field, Notice } from '@/components/ui'
import { distanceMeters } from '@/domain/geo'
import type { QueuedEvent } from '../offline/queue'
import type { Office } from './panel'

export type GateInput = Pick<QueuedEvent, 'locationMode' | 'lat' | 'lng' | 'reason' | 'photo'>
type Gps = { state: 'mencari' } | { state: 'ada'; lat: number; lng: number; distance: number } | { state: 'gagal'; message: string }

const MODES = [
  { key: 'sim_kantor', label: 'Di kantor', note: 'Simulasi', Icon: Building2 },
  { key: 'sim_luar', label: 'Di luar', note: 'Simulasi', Icon: Navigation },
  { key: 'gps', label: 'GPS asli', note: 'Lokasi Anda', Icon: LocateFixed },
] as const
type Mode = (typeof MODES)[number]['key']

export function GateDialog(props: { type: 'in' | 'out' | null; office: Office; busy: boolean; error: { message: string; field?: string } | null; onClose: () => void; onSubmit: (input: GateInput) => void }) {
  return (
    <Dialog open={props.type !== null} onClose={props.onClose} title={props.type === 'out' ? 'Absen pulang' : 'Absen masuk'}>
      {props.type && <GateForm {...props} type={props.type} />}
    </Dialog>
  )
}

function GateForm({ type, office, busy, error, onSubmit }: { type: 'in' | 'out'; office: Office; busy: boolean; error: { message: string; field?: string } | null; onSubmit: (input: GateInput) => void }) {
  const [mode, setMode] = useState<Mode>('sim_kantor')
  const [gps, setGps] = useState<Gps | null>(null)
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)

  const locate = () => {
    setGps({ state: 'mencari' })
    if (!navigator.geolocation) return setGps({ state: 'gagal', message: 'Perangkat ini tidak mendukung GPS.' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setGps({ state: 'ada', lat: coords.latitude, lng: coords.longitude, distance: distanceMeters(office, { lat: coords.latitude, lng: coords.longitude }) }),
      (e) => setGps({ state: 'gagal', message: e.code === e.PERMISSION_DENIED ? 'Izin lokasi ditolak. Aktifkan di pengaturan peramban, atau absen dengan alasan.' : 'Lokasi tidak ditemukan. Coba lagi, atau absen dengan alasan.' }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    )
  }
  const pick = (next: Mode) => { setMode(next); if (next === 'gps') locate() }

  const outside = mode === 'sim_luar' || (mode === 'gps' && (gps?.state === 'gagal' || (gps?.state === 'ada' && gps.distance > office.radiusM)))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (outside && !reason.trim()) { setMissing(true); document.getElementById('alasan-lokasi')?.focus(); return }
    const point = mode === 'gps' && gps?.state === 'ada' ? { lat: gps.lat, lng: gps.lng } : {}
    onSubmit({ locationMode: mode === 'gps' && gps?.state !== 'ada' ? 'none' : mode, ...point, reason: outside ? reason.trim() : null, photo: photo?.split(',')[1] ?? null })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Lokasi</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map(({ key, label, note, Icon }) => (
            <label key={key} className={cx('flex min-h-20 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2 text-center text-sm has-focus-visible:outline-2 has-focus-visible:outline-accent', mode === key ? 'border-accent bg-accent-soft text-accent' : 'border-line')}>
              <input type="radio" name="lokasi" className="sr-only" checked={mode === key} onChange={() => pick(key)} />
              <Icon aria-hidden className="size-5" /><span className="font-semibold">{label}</span><span className={cx('text-xs', mode !== key && 'text-muted')}>{note}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted" aria-live="polite">
          {mode === 'sim_kantor' && `Dianggap berada di ${office.name}. Lokasi asli Anda tidak dibaca.`}
          {mode === 'sim_luar' && 'Dianggap berada sekitar 1,9 km dari kantor. Lokasi asli Anda tidak dibaca.'}
          {mode === 'gps' && gps?.state === 'mencari' && 'Mencari lokasi Anda…'}
          {mode === 'gps' && gps?.state === 'ada' && `Anda ${gps.distance.toLocaleString('id-ID')} meter dari ${office.name}. Koordinat ini disimpan di ruang demo Anda.`}
          {mode === 'gps' && gps?.state === 'gagal' && gps.message}
        </p>
      </fieldset>

      {outside && (
        <Field label="Alasan absen di luar kantor" htmlFor="alasan-lokasi" hint="Atasan akan meninjau absen ini." error={missing && !reason.trim() ? 'Isi alasannya terlebih dahulu.' : null}>
          <textarea id="alasan-lokasi" className="control" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={missing && !reason.trim()} />
        </Field>
      )}

      <Selfie photo={photo} onChange={setPhoto} />
      {error && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
      <Button type="submit" className="min-h-14 w-full text-base" disabled={busy || (mode === 'gps' && gps?.state === 'mencari')}>
        {busy ? 'Mencatat…' : type === 'out' ? 'Catat absen pulang' : 'Catat absen masuk'}
      </Button>
    </form>
  )
}

function Selfie({ photo, onChange }: { photo: string | null; onChange: (photo: string | null) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const alive = useRef(true)
  const [state, setState] = useState<'mati' | 'menyala' | 'aktif'>('mati')
  const [error, setError] = useState('')

  const stop = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }, [])
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop() } }, [stop])

  const start = async () => {
    setError(''); onChange(null); setState('menyala')
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false })
      if (!alive.current) return media.getTracks().forEach((t) => t.stop())
      stream.current = media
      setState('aktif')
      if (video.current) { video.current.srcObject = media; await video.current.play() }
    } catch {
      if (!alive.current) return
      stop(); setState('mati')
      setError('Kamera tidak tersedia atau izinnya ditolak. Anda tetap bisa absen tanpa foto.')
    }
  }
  const capture = () => {
    const v = video.current
    if (!v?.videoWidth) return
    const width = 480, canvas = document.createElement('canvas')
    canvas.width = width; canvas.height = Math.round((v.videoHeight / v.videoWidth) * width)
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height)
    onChange(canvas.toDataURL('image/jpeg', 0.72))
    stop(); setState('mati')
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold">Selfie <span className="font-normal text-muted">(opsional)</span></p>
      <video ref={video} playsInline muted className={cx('mb-2 aspect-4/3 w-full -scale-x-100 rounded-lg bg-nav object-cover', state !== 'aktif' && 'hidden')} aria-label="Pratinjau kamera" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="Selfie yang akan dikirim" className="mb-2 aspect-4/3 w-full rounded-lg object-cover" />}
      {state === 'aktif'
        ? <Button className="w-full" onClick={capture}><Camera aria-hidden className="size-4" />Ambil foto</Button>
        : photo
          ? <Button variant="secondary" className="w-full" onClick={() => void start()}><RotateCcw aria-hidden className="size-4" />Foto ulang</Button>
          : <Button variant="secondary" className="w-full" disabled={state === 'menyala'} onClick={() => void start()}><Camera aria-hidden className="size-4" />{state === 'menyala' ? 'Menyalakan kamera…' : 'Nyalakan kamera'}</Button>}
      <p className="mt-2 text-sm text-muted">{error || 'Foto hanya bisa dilihat dari ruang demo Anda dan ikut terhapus bersama ruangnya. Tanpa foto, absen ditandai "tanpa foto".'}</p>
    </div>
  )
}
