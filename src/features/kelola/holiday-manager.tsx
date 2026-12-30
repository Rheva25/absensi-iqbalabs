'use client'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { deleteHolidayAction, saveHolidayAction } from '@/app/actions'
import { Dialog } from '@/components/dialog'
import { Badge, Button, cx, Empty, Field, Notice, Panel } from '@/components/ui'
import { HOLIDAY_KIND_LABEL, type Holiday, type HolidayKind } from '@/domain/holidays'
import { dayName, longDate, mediumDate } from '@/domain/time'
import { useAction } from '../use-action'

const TONE = { nasional: 'bad', cuti_bersama: 'leave', perusahaan: 'accent' } as const

export function HolidayManager({ rows, today, year, header }: { rows: Holiday[]; today: string; year: string; header: ReactNode }) {
  const [edit, setEdit] = useState<Holiday | 'baru' | null>(null)
  const [remove, setRemove] = useState<Holiday | null>(null)
  const { run, pending, error, clearError } = useAction()
  const router = useRouter()
  const close = () => { setEdit(null); setRemove(null); clearError() }
  const current = edit && edit !== 'baru' ? edit : null
  return (
    <>
      {header}
      <Panel title={`${rows.length} hari libur`} action={<Button onClick={() => setEdit('baru')}><Plus aria-hidden className="size-4" />Tambah libur</Button>}>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((h) => (
              <li key={h.date} className={cx('flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 sm:px-5', h.date < today && 'text-muted')}>
                <span className="w-36 text-sm"><span className="tabular block font-semibold">{mediumDate(h.date)}</span><span className="text-muted">{dayName(h.date)}</span></span>
                <span className="min-w-0 flex-1 basis-48 font-medium">{h.name}</span>
                <Badge tone={TONE[h.kind]}>{HOLIDAY_KIND_LABEL[h.kind]}</Badge>
                <span className="flex">
                  <button type="button" onClick={() => setEdit(h)} aria-label={`Ubah ${h.name}`} className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Pencil aria-hidden className="size-4" /></button>
                  <button type="button" onClick={() => setRemove(h)} aria-label={`Hapus ${h.name}`} className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-bad-soft hover:text-bad"><Trash2 aria-hidden className="size-4" /></button>
                </span>
              </li>
            ))}
          </ul>
        ) : <Empty title={`Belum ada hari libur pada ${year}`} />}
      </Panel>
      <Dialog open={!!edit} onClose={close} title={current ? 'Ubah hari libur' : 'Tambah hari libur'}>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const date = String(f.get('date'))
          run(() => saveHolidayAction({ original: current?.date ?? null, date, name: String(f.get('name')), kind: String(f.get('kind')) as HolidayKind }), () => { close(); if (date.slice(0, 4) !== year) router.replace(`/libur?tahun=${date.slice(0, 4)}`) })
        }}>
          <Field label="Nama" htmlFor="libur-nama"><input id="libur-nama" name="name" required maxLength={120} defaultValue={current?.name ?? ''} className="control" /></Field>
          <Field label="Tanggal" htmlFor="libur-tanggal"><input id="libur-tanggal" name="date" type="date" required min="2026-01-01" max="2027-12-31" defaultValue={current?.date ?? ''} className="control" /></Field>
          <Field label="Jenis" htmlFor="libur-jenis"><select id="libur-jenis" name="kind" defaultValue={current?.kind ?? 'perusahaan'} className="control">{Object.entries(HOLIDAY_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <p className="text-sm text-muted">Cuti yang sudah diajukan pada tanggal ini otomatis dikembalikan ke saldo.</p>
          {error && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Kembali</Button><Button type="submit" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</Button></div>
        </form>
      </Dialog>
      <Dialog open={!!remove} onClose={close} title="Hapus hari libur?">
        <p>{remove && `${remove.name}, ${longDate(remove.date)}, akan menjadi hari biasa. Cuti yang mencakup tanggal ini kembali memotong saldo.`}</p>
        {error && <div role="alert" className="mt-3"><Notice tone="bad">{error.message}</Notice></div>}
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={close}>Kembali</Button><Button variant="danger" disabled={pending} onClick={() => remove && run(() => deleteHolidayAction(remove.date), close)}>Hapus libur</Button></div>
      </Dialog>
    </>
  )
}
