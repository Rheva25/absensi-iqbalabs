'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useApp } from './provider'

const post = (message: object) => { if ('serviceWorker' in navigator) void navigator.serviceWorker.ready.then((r) => r.active?.postMessage(message)).catch(() => {}) }
/** Halaman tersimpan memuat data peran sebelumnya, jadi harus dibuang saat berganti identitas. */
export const clearPageCache = () => post({ type: 'bersihkan' })

/** Mendaftarkan service worker, menyimpan halaman yang dibuka, dan menawarkan versi baru. */
export function PageCacher() {
  const path = usePathname()
  const query = useSearchParams().toString()
  const { online } = useApp()
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    let reloading = false
    const hadController = !!navigator.serviceWorker.controller
    const swap = () => { if (hadController && !reloading) { reloading = true; location.reload() } }
    navigator.serviceWorker.addEventListener('controllerchange', swap)
    void navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`).then((reg) => {
      const check = (sw: ServiceWorker | null) => { if (sw?.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw) }
      check(reg.waiting)
      reg.addEventListener('updatefound', () => { const sw = reg.installing; sw?.addEventListener('statechange', () => check(sw)) })
    }).catch((e) => console.error('Service worker gagal didaftarkan', e))
    return () => navigator.serviceWorker.removeEventListener('controllerchange', swap)
  }, [])

  useEffect(() => {
    if (!online || process.env.NODE_ENV !== 'production') return
    const timer = setTimeout(() => post({ type: 'simpan', url: path + (query ? `?${query}` : '') }), 1200)
    return () => clearTimeout(timer)
  }, [path, query, online])

  if (!waiting) return null
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-accent-soft px-4 py-1.5 text-sm font-medium text-accent">
      Versi baru aplikasi tersedia.
      <button type="button" className="min-h-9 font-bold underline underline-offset-2" onClick={() => waiting.postMessage({ type: 'aktifkan' })}>Perbarui sekarang</button>
    </div>
  )
}
