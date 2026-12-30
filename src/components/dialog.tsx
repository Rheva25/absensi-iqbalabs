'use client'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** Dialog bawaan peramban: fokus terkurung, Escape menutup, fokus kembali ke pemicunya. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref} aria-labelledby={id} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-surface text-ink sm:m-auto sm:max-w-lg sm:rounded-2xl"
    >
      {open && (
        <div className="pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface py-2 pl-5 pr-2">
            <h2 id={id} className="text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-sunken"><X aria-hidden className="size-5" /></button>
          </div>
          <div className="px-5">{children}</div>
        </div>
      )}
    </dialog>
  )
}
