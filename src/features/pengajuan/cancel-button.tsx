'use client'
import { useState } from 'react'
import { cancelAction } from '@/app/actions'
import { Dialog } from '@/components/dialog'
import { Button, Notice } from '@/components/ui'
import { useAction } from '../use-action'

export function CancelButton({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false)
  const { run, pending, error } = useAction()
  return (
    <>
      <Button variant="quiet" className="px-2" onClick={() => setOpen(true)}>Batalkan</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Batalkan pengajuan?">
        <p>{title} akan dibatalkan. Hari cuti yang dicadangkan kembali ke saldo.</p>
        {error && <div className="mt-3"><Notice tone="bad">{error.message}</Notice></div>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>Tidak jadi</Button>
          <Button variant="danger" disabled={pending} onClick={() => run(() => cancelAction(id), () => setOpen(false))}>Batalkan pengajuan</Button>
        </div>
      </Dialog>
    </>
  )
}
