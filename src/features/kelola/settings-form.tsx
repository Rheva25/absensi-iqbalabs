'use client'
import { LocateFixed } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { saveSettingsAction } from '@/app/actions'
import { Button, Field, Notice } from '@/components/ui'
import { useAction } from '../use-action'

type Settings = { officeName: string; officeLat: number; officeLng: number; radiusM: number; toleranceMin: number; defaultQuota: number }

export function SettingsForm({ initial }: { initial: Settings }) {
  const { run, pending, error } = useAction()
  const [point, setPoint] = useState({ lat: String(initial.officeLat), lng: String(initial.officeLng) })
  const [gps, setGps] = useState('')
  const locate = () => {
    setGps('Mencari lokasi…')
    if (!navigator.geolocation) return setGps('Perangkat ini tidak mendukung GPS.')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setPoint({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) }); setGps('Lokasi Anda terisi. Tekan simpan untuk memakainya.') },
      () => setGps('Lokasi tidak bisa dibaca. Isi koordinat secara manual.'), { enableHighAccuracy: true, timeout: 12_000 })
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), num = (k: string) => Number(f.get(k))
    run(() => saveSettingsAction({ officeName: String(f.get('officeName')), officeLat: num('officeLat'), officeLng: num('officeLng'), radiusM: num('radiusM'), toleranceMin: num('toleranceMin'), defaultQuota: num('defaultQuota') }))
  }
  return (
    <form onSubmit={submit} className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-lg font-bold">Lokasi kantor</h2>
        <Field label="Nama kantor" htmlFor="s-nama"><input id="s-nama" name="officeName" required defaultValue={initial.officeName} maxLength={80} className="control" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Lintang" htmlFor="s-lat"><input id="s-lat" name="officeLat" type="number" step="any" required min={-90} max={90} value={point.lat} onChange={(e) => setPoint({ ...point, lat: e.target.value })} className="control" /></Field>
          <Field label="Bujur" htmlFor="s-lng"><input id="s-lng" name="officeLng" type="number" step="any" required min={-180} max={180} value={point.lng} onChange={(e) => setPoint({ ...point, lng: e.target.value })} className="control" /></Field>
        </div>
        <div><Button variant="secondary" onClick={locate}><LocateFixed aria-hidden className="size-4" />Pakai lokasi saya sekarang</Button><p aria-live="polite" className="mt-2 text-sm text-muted">{gps || 'Berguna untuk mencoba absen dengan GPS asli.'}</p></div>
        <Field label="Radius absen (meter)" htmlFor="s-radius" hint="Absen di luar radius tetap diterima, tetapi wajib beralasan dan ditinjau."><input id="s-radius" name="radiusM" type="number" inputMode="numeric" required min={20} max={5000} defaultValue={initial.radiusM} className="control" /></Field>
      </section>
      <section className="space-y-4">
        <h2 className="text-lg font-bold">Aturan</h2>
        <Field label="Toleransi terlambat (menit)" htmlFor="s-toleransi"><input id="s-toleransi" name="toleranceMin" type="number" inputMode="numeric" required min={0} max={60} defaultValue={initial.toleranceMin} className="control" /></Field>
        <Field label="Jatah cuti karyawan baru (hari per tahun)" htmlFor="s-jatah" hint="Jatah karyawan yang sudah ada diubah dari halaman Karyawan."><input id="s-jatah" name="defaultQuota" type="number" inputMode="numeric" required min={0} max={60} defaultValue={initial.defaultQuota} className="control" /></Field>
      </section>
      {error && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
      <Button type="submit" className="min-h-12 px-8 text-base" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan pengaturan'}</Button>
    </form>
  )
}
