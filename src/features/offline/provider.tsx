'use client'
import { CircleCheck, CircleX, CloudOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '@/components/ui'
import { allEvents, putEvent, removeEvent, sendEvent, type QueuedEvent } from './queue'

type Toast = { id: number; ok: boolean; text: string }
type Value = {
  online: boolean; queue: QueuedEvent[]; roomId: string; employeeId: string
  enqueue: (event: QueuedEvent) => Promise<void>; dismiss: (id: string) => Promise<void>; flush: () => Promise<void>; toast: (text: string, ok?: boolean) => void
}
const Context = createContext<Value | null>(null)
export const useApp = () => useContext(Context)!

export function AppProvider({ roomId, employeeId, children }: { roomId: string; employeeId: string; children: ReactNode }) {
  const router = useRouter()
  const [online, setOnline] = useState(true)
  const [queue, setQueue] = useState<QueuedEvent[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const busy = useRef(false)

  const toast = useCallback((text: string, ok = true) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, ok, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ok ? 4000 : 7000)
  }, [])

  const reload = useCallback(async () => setQueue((await allEvents()).filter((e) => e.roomId === roomId)), [roomId])

  const flush = useCallback(async () => {
    if (busy.current || !navigator.onLine) return
    busy.current = true
    try {
      // Hanya absen milik identitas yang sedang aktif. Milik peran lain menunggu sampai peran itu dibuka lagi.
      const mine = (await allEvents()).filter((e) => e.roomId === roomId && e.employeeId === employeeId && e.state === 'menunggu')
      let sent = 0
      for (const { state: _s, message: _m, ...event } of mine) {
        const result = await sendEvent(event, true)
        if (result.kind === 'gagal') break
        if (result.kind === 'ok') { await removeEvent(event.id); sent++ } else await putEvent({ ...event, state: 'ditolak', message: result.message })
      }
      if (sent) { toast(`${sent} absen offline terkirim.`); router.refresh() }
      if (mine.length) await reload()
    } finally {
      busy.current = false
    }
  }, [employeeId, reload, roomId, router, toast])

  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); if (navigator.onLine) void flush() }
    update()
    // Ruang lama sudah tidak ada di server, jadi antreannya tidak mungkin terkirim.
    void allEvents().then(async (all) => { for (const e of all) if (e.roomId !== roomId) await removeEvent(e.id); await reload() }).catch(() => {})
    const visible = () => { if (document.visibilityState === 'visible') update() }
    const timer = setInterval(() => void flush(), 30_000)
    window.addEventListener('online', update); window.addEventListener('offline', update); document.addEventListener('visibilitychange', visible)
    return () => { clearInterval(timer); window.removeEventListener('online', update); window.removeEventListener('offline', update); document.removeEventListener('visibilitychange', visible) }
  }, [flush, reload, roomId])

  const value = useMemo<Value>(() => ({
    online, queue, roomId, employeeId, toast, flush,
    enqueue: async (event) => { await putEvent(event); await reload() },
    dismiss: async (id) => { await removeEvent(id); await reload() },
  }), [online, queue, roomId, employeeId, toast, flush, reload])

  return (
    <Context value={value}>
      {children}
      <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 lg:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} className="flex max-w-md items-start gap-2.5 rounded-lg bg-nav px-4 py-3 text-sm font-medium text-nav-ink shadow-lg ring-1 ring-white/10">
            {t.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-400" /> : <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-rose-300" />}
            {t.text}
          </div>
        ))}
      </div>
    </Context>
  )
}

export function OfflineBanner({ renderedAt }: { renderedAt: string }) {
  const { online, queue } = useApp()
  if (online) return null
  const waiting = queue.filter((e) => e.state === 'menunggu').length
  return (
    <div role="status" className={cx('no-print flex items-center justify-center gap-2 bg-warn-soft px-4 py-2 text-center text-sm font-medium text-warn')}>
      <CloudOff aria-hidden className="size-4 shrink-0" />
      <span>Anda sedang offline. Data terakhir diperbarui {renderedAt}.{waiting ? ` ${waiting} absen menunggu dikirim.` : ''}</span>
    </div>
  )
}
