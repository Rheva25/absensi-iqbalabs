'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { ActionResult } from '@/app/actions'
import { useApp } from './offline/provider'

/** Menjalankan server action dengan status proses, pesan kesalahan di tempat, dan pesan berhasil. */
export function useAction() {
  const router = useRouter()
  const { toast } = useApp()
  const [pending, start] = useTransition()
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)

  const run = (action: () => Promise<ActionResult>, onDone?: () => void) => start(async () => {
    setError(null)
    let result: ActionResult
    try {
      result = await action()
    } catch {
      result = { ok: false, message: navigator.onLine ? 'Server tidak bisa dihubungi. Coba lagi.' : 'Tindakan ini perlu koneksi internet.' }
    }
    if (result.ok) {
      if (result.message) toast(result.message)
      onDone?.()
      return
    }
    if (result.expired) return router.push('/?berakhir=1')
    setError({ message: result.message, field: result.field })
  })
  return { run, pending, error, clearError: () => setError(null) }
}
