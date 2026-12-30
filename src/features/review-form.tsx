'use client'
import { useState } from 'react'
import { reviewAction } from '@/app/actions'
import { Button, Field } from '@/components/ui'
import { useAction } from './use-action'

export function ReviewForm({ employeeId, date }: { employeeId: string; date: string }) {
  const [note, setNote] = useState('')
  const { run, pending, error } = useAction()
  const id = `catatan-${employeeId}-${date}`
  return (
    <form className="space-y-3 rounded-xl border border-line bg-surface p-4" onSubmit={(e) => e.preventDefault()}>
      <Field label="Catatan peninjau" htmlFor={id} hint="Wajib diisi bila absen dinyatakan tidak sah." error={error?.message}>
        <input id={id} className="control" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run(() => reviewAction(employeeId, date, true, note))}>Nyatakan sah</Button>
        <Button variant="danger" disabled={pending} onClick={() => run(() => reviewAction(employeeId, date, false, note))}>Tidak sah</Button>
      </div>
    </form>
  )
}
