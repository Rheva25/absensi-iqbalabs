'use client'
import { ArrowRight, ClipboardCheck, Fingerprint, UsersRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { enterAction } from '@/app/actions'
import { Notice } from '@/components/ui'
import { clearPageCache } from './offline/pages'

const ROLES = [
  { key: 'karyawan', title: 'Karyawan', text: 'Absen, lihat jadwal, ajukan cuti atau koreksi', Icon: Fingerprint },
  { key: 'atasan', title: 'Atasan', text: 'Pantau tim dan putuskan pengajuan', Icon: ClipboardCheck },
  { key: 'hr', title: 'HR', text: 'Atur jadwal, hari libur, karyawan, dan laporan', Icon: UsersRound },
] as const

export function RoleButtons() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [picked, setPicked] = useState('')
  const [error, setError] = useState('')
  const enter = (key: (typeof ROLES)[number]['key']) => start(async () => {
    setPicked(key); setError('')
    const result = await enterAction(key).catch(() => ({ ok: false as const, message: 'Server tidak bisa dihubungi. Periksa koneksi Anda.' }))
    if (!result.ok) return setError(result.message)
    clearPageCache()
    router.push(key === 'karyawan' ? '/beranda' : '/pantau')
  })
  return (
    <>
      <ul className="space-y-2.5">
        {ROLES.map(({ key, title, text, Icon }) => (
          <li key={key}>
            <button type="button" disabled={pending} onClick={() => enter(key)} className="group flex min-h-20 w-full items-center gap-4 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors duration-150 hover:border-accent hover:bg-accent-soft disabled:opacity-60">
              <Icon aria-hidden className="size-6 shrink-0 text-accent" />
              <span className="min-w-0 flex-1"><span className="block font-bold">{title}</span><span className="block text-sm text-muted">{pending && picked === key ? 'Menyiapkan ruang demo Anda…' : text}</span></span>
              <ArrowRight aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </li>
        ))}
      </ul>
      {error && <div role="alert" className="mt-3"><Notice tone="bad">{error}</Notice></div>}
    </>
  )
}
