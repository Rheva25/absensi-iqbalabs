'use client'
import { Pencil, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { saveEmployeeAction } from '@/app/actions'
import { Dialog } from '@/components/dialog'
import { Avatar, Button, cx, Empty, Field, Notice, PageHeader, Panel } from '@/components/ui'
import { ROLE_LABEL, type Role } from '@/domain/approval'
import { DEPARTMENTS, departmentName, type DepartmentId } from '@/domain/departments'
import { SHIFT_CODES, shiftHours, SHIFTS, type ShiftCode } from '@/domain/shifts'
import { useAction } from '../use-action'

type Person = { id: string; name: string; position: string; department: string; role: Role; managerId: string | null; defaultShift: ShiftCode; workdays: number[]; annualQuota: number; remaining: number }
const DAYS = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [0, 'Min']] as const

export function EmployeeManager({ people, managers, year, defaultQuota }: { people: Person[]; managers: { id: string; name: string }[]; year: number; defaultQuota: number }) {
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<Person | 'baru' | null>(null)
  const q = query.trim().toLowerCase()
  const shown = people.filter((p) => !q || `${p.name} ${p.position} ${departmentName(p.department)}`.toLowerCase().includes(q))
  return (
    <>
      <PageHeader title="Karyawan" note={`${people.length} orang`}><Button onClick={() => setEdit('baru')}><Plus aria-hidden className="size-4" />Tambah karyawan</Button></PageHeader>
      <div className="relative mb-4 max-w-sm"><Search aria-hidden className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" /><input type="search" aria-label="Cari nama, jabatan, atau departemen" placeholder="Cari nama atau jabatan" value={query} onChange={(e) => setQuery(e.target.value)} className="control pl-9" /></div>
      <Panel>
        {shown.length ? (
          <ul className="divide-y divide-line">
            {shown.map((p) => (
              <li key={p.id} className="flex items-center gap-x-5 gap-y-1 px-4 py-2.5 sm:px-5">
                <Avatar name={p.name} />
                <span className="min-w-0 flex-1 text-sm leading-tight"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-muted">{p.position}, {departmentName(p.department)}</span></span>
                <span className="hidden w-20 text-sm md:block">{ROLE_LABEL[p.role]}</span>
                <span className="hidden w-24 text-sm md:block">{SHIFTS[p.defaultShift].name}</span>
                <span className="tabular hidden w-36 text-right text-sm sm:block"><span className="font-semibold">{p.remaining}</span> <span className="text-muted">dari {p.annualQuota} hari cuti</span></span>
                <button type="button" onClick={() => setEdit(p)} aria-label={`Ubah data ${p.name}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Pencil aria-hidden className="size-4" /></button>
              </li>
            ))}
          </ul>
        ) : <Empty title="Tidak ada yang cocok">Coba kata kunci lain.</Empty>}
      </Panel>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit === 'baru' ? 'Tambah karyawan' : 'Ubah data karyawan'}>
        {edit && <Form key={edit === 'baru' ? 'baru' : edit.id} person={edit === 'baru' ? null : edit} managers={managers} year={year} defaultQuota={defaultQuota} onClose={() => setEdit(null)} />}
      </Dialog>
    </>
  )
}

function Form({ person, managers, year, defaultQuota, onClose }: { person: Person | null; managers: { id: string; name: string }[]; year: number; defaultQuota: number; onClose: () => void }) {
  const { run, pending, error } = useAction()
  const [days, setDays] = useState(person?.workdays ?? [1, 2, 3, 4, 5])
  const needsManager = !person || person.role === 'karyawan'
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '')
      run(() => saveEmployeeAction({ id: person?.id ?? null, name: get('name'), position: get('position'), department: get('department') as DepartmentId, managerId: get('managerId') || null, defaultShift: get('defaultShift') as ShiftCode, workdays: days, annualQuota: Number(get('annualQuota')) }), onClose)
    }}>
      <Field label="Nama" htmlFor="k-nama" hint={person ? undefined : 'Ini demo. Gunakan nama fiktif.'}><input id="k-nama" name="name" required minLength={2} maxLength={80} defaultValue={person?.name} className="control" /></Field>
      <Field label="Jabatan" htmlFor="k-jabatan"><input id="k-jabatan" name="position" required minLength={2} maxLength={80} defaultValue={person?.position} className="control" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Departemen" htmlFor="k-dep"><select id="k-dep" name="department" defaultValue={person?.department} className="control">{Object.entries(DEPARTMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {needsManager && <Field label="Atasan langsung" htmlFor="k-atasan"><select id="k-atasan" name="managerId" required defaultValue={person?.managerId ?? ''} className="control"><option value="" disabled>Pilih atasan</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        <Field label="Shift bawaan" htmlFor="k-shift"><select id="k-shift" name="defaultShift" defaultValue={person?.defaultShift} className="control">{SHIFT_CODES.map((c) => <option key={c} value={c}>{SHIFTS[c].name} ({shiftHours(c)})</option>)}</select></Field>
        <Field label={`Jatah cuti per tahun`} htmlFor="k-jatah" hint={person ? `Sisa ${year}: ${person.remaining} hari` : undefined}><input id="k-jatah" name="annualQuota" type="number" inputMode="numeric" required min={0} max={60} defaultValue={person?.annualQuota ?? defaultQuota} className="control" /></Field>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Hari kerja</legend>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map(([d, label]) => { const on = days.includes(d); return (
            <label key={d} className={cx('flex size-12 items-center justify-center rounded-lg border text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-accent', on ? 'border-accent bg-accent-soft text-accent' : 'border-control text-muted')}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])} />{label}</label>) })}
        </div>
        {person && <p className="mt-2 text-sm text-muted">Perubahan shift bawaan dan hari kerja berlaku mulai besok.</p>}
      </fieldset>
      {error && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Kembali</Button><Button type="submit" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</Button></div>
    </form>
  )
}
