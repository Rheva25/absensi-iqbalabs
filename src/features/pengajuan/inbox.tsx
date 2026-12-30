'use client'
import { Check, TriangleAlert, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { approveManyAction, decideAction } from '@/app/actions'
import { Dialog } from '@/components/dialog'
import { Avatar, Button, Field, Notice } from '@/components/ui'
import { useAction } from '../use-action'

type Item = { id: string; name: string; position: string; title: string; warnings: string[]; details: ReactNode }

export function Inbox({ items }: { items: Item[] }) {
  const [rejecting, setRejecting] = useState<Item | null>(null)
  const [note, setNote] = useState('')
  const [bulk, setBulk] = useState(false)
  const { run, pending, error, clearError } = useAction()
  const clean = items.filter((i) => !i.warnings.length)
  const close = () => { setRejecting(null); setBulk(false); setNote(''); clearError() }
  return (
    <>
      {clean.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sunken px-4 py-2.5 sm:px-5">
          <p className="text-sm">{clean.length} dari {items.length} pengajuan tidak bertabrakan dengan cuti rekan lain.</p>
          <Button variant="secondary" disabled={pending} onClick={() => setBulk(true)}>Setujui {clean.length} sekaligus</Button>
        </div>
      )}
      {error && !rejecting && !bulk && <div role="alert" className="p-4"><Notice tone="bad">{error.message}</Notice></div>}
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-4 py-4 sm:px-5">
            <div className="flex min-w-0 flex-1 basis-80 gap-3">
              <Avatar name={i.name} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{i.name}<span className="font-normal text-muted">, {i.position}</span></p>
                <p className="mt-1.5 text-sm font-semibold">{i.title}</p>
                {i.details}
                {i.warnings.map((w) => <p key={w} className="mt-2 flex items-start gap-1.5 text-sm font-medium text-warn"><TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{w}</p>)}
              </div>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button className="flex-1" disabled={pending} aria-label={`Setujui ${i.title.toLowerCase()} ${i.name}`} onClick={() => run(() => decideAction(i.id, true, ''))}><Check aria-hidden className="size-4" />Setujui</Button>
              <Button variant="danger" className="flex-1" disabled={pending} aria-label={`Tolak ${i.title.toLowerCase()} ${i.name}`} onClick={() => { clearError(); setRejecting(i) }}><X aria-hidden className="size-4" />Tolak</Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!rejecting} onClose={close} title={`Tolak ${rejecting?.title.toLowerCase() ?? ''}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const target = rejecting; if (target) run(() => decideAction(target.id, false, note), close) }}>
          <Field label="Alasan penolakan" htmlFor="alasan-tolak" hint={`${rejecting?.name} akan membaca alasan ini.`} error={error?.message}>
            <textarea id="alasan-tolak" autoFocus rows={3} maxLength={300} className="control" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Kembali</Button><Button type="submit" variant="danger" disabled={pending}>{pending ? 'Menyimpan…' : 'Tolak pengajuan'}</Button></div>
        </form>
      </Dialog>
      <Dialog open={bulk} onClose={close} title={`Setujui ${clean.length} pengajuan?`}>
        <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">{clean.map((i) => <li key={i.id}>{i.name}: {i.title}</li>)}</ul>
        {error && <div role="alert" className="mb-4"><Notice tone="bad">{error.message}</Notice></div>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Kembali</Button><Button disabled={pending} onClick={() => run(() => approveManyAction(clean.map((i) => i.id)), close)}>{pending ? 'Menyimpan…' : 'Setujui semua'}</Button></div>
      </Dialog>
    </>
  )
}
