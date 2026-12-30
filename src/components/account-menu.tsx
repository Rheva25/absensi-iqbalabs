'use client'
import { Check, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { enterAction, leaveAction, resetAction } from '@/app/actions'
import { ROLE_LABEL, type Role } from '@/domain/approval'
import { useApp } from '@/features/offline/provider'
import { clearEvents } from '@/features/offline/queue'
import { clearPageCache } from '@/features/offline/pages'
import { useAction } from '@/features/use-action'
import { Dialog } from './dialog'
import { Avatar, Button, cx, Notice } from './ui'

const PERSONAS = [
  { key: 'karyawan', id: 'k01', name: 'Dimas Pratama', role: 'Karyawan' },
  { key: 'atasan', id: 'a01', name: 'Sari Wulandari', role: 'Atasan' },
  { key: 'hr', id: 'h01', name: 'Ratna Kusuma', role: 'HR' },
  { key: 'hr2', id: 'h02', name: 'Bagus Hartono', role: 'HR kedua' },
] as const
const THEMES = [{ key: '', label: 'Sistem', Icon: Monitor }, { key: 'light', label: 'Terang', Icon: Sun }, { key: 'dark', label: 'Gelap', Icon: Moon }] as const

export function AccountMenu({ me }: { me: { id: string; name: string; role: Role } }) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState<'reset' | 'hapus' | null>(null)
  const [theme, setTheme] = useState('')
  const router = useRouter()
  const { online } = useApp()
  const { run, pending, error, clearError } = useAction()
  useEffect(() => { try { setTheme(localStorage.getItem('tema') ?? '') } catch {} }, [])

  const close = () => { setOpen(false); setConfirm(null); clearError() }
  const pickTheme = (key: string) => {
    setTheme(key)
    try { if (key) localStorage.setItem('tema', key); else localStorage.removeItem('tema') } catch {}
    window.dispatchEvent(new Event('tema'))
  }
  const go = (href: string) => { clearPageCache(); close(); router.push(href); router.refresh() }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Akun: ${me.name}, ${ROLE_LABEL[me.role]}. Ganti peran dan pengaturan demo`} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-sunken">
        <Avatar name={me.name} />
        <span className="hidden text-sm leading-tight sm:block"><span className="block font-semibold">{me.name}</span><span className="block text-muted">{ROLE_LABEL[me.role]}</span></span>
      </button>
      <Dialog open={open} onClose={close} title="Akun demo">
        {confirm ? (
          <div className="space-y-4">
            <p>{confirm === 'reset'
              ? 'Semua absen, pengajuan, dan perubahan yang Anda buat akan dihapus, lalu data contoh dibuat ulang.'
              : 'Ruang demo beserta semua foto dan data di dalamnya dihapus sekarang juga. Tindakan ini tidak bisa dibatalkan.'}</p>
            {error && <Notice tone="bad">{error.message}</Notice>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirm(null)}>Kembali</Button>
              <Button variant="danger" disabled={pending} onClick={() => run(confirm === 'reset' ? resetAction : leaveAction, () => { void clearEvents(); go(confirm === 'reset' ? '/beranda' : '/') })}>
                {pending ? 'Memproses…' : confirm === 'reset' ? 'Atur ulang data' : 'Hapus ruang demo'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <section>
              <h3 className="mb-2 text-sm font-semibold">Masuk sebagai</h3>
              <ul className="space-y-1.5">
                {PERSONAS.map((p) => {
                  const on = p.id === me.id
                  return (
                    <li key={p.key}>
                      <button type="button" disabled={pending || on || !online} aria-current={on || undefined} onClick={() => run(() => enterAction(p.key), () => go('/beranda'))}
                        className={cx('flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors duration-150', on ? 'border-accent bg-accent-soft' : 'border-line hover:bg-sunken')}>
                        <Avatar name={p.name} /><span className="text-sm leading-tight"><span className="block font-semibold">{p.name}</span><span className="text-muted">{p.role}</span></span>
                        {on && <Check aria-hidden className="ml-auto size-5 text-accent" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {error && <p role="alert" className="mt-2 text-sm font-medium text-bad">{error.message}</p>}
            </section>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Tampilan</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {THEMES.map(({ key, label, Icon }) => (
                  <label key={label} className={cx('flex min-h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-accent', theme === key ? 'border-accent bg-accent-soft text-accent' : 'border-line')}>
                    <input type="radio" name="tema" className="sr-only" checked={theme === key} onChange={() => pickTheme(key)} /><Icon aria-hidden className="size-4" />{label}
                  </label>
                ))}
              </div>
            </fieldset>
            <section className="space-y-1.5 border-t border-line pt-4">
              <Button variant="secondary" className="w-full" disabled={!online} onClick={() => setConfirm('reset')}><RotateCcw aria-hidden className="size-4" />Atur ulang data demo</Button>
              <Button variant="danger" className="w-full" disabled={!online} onClick={() => setConfirm('hapus')}><Trash2 aria-hidden className="size-4" />Hapus ruang demo dan keluar</Button>
              <p className="pt-1 text-sm text-muted">Tanpa aktivitas selama 24 jam, ruang ini ditutup dan datanya dihapus otomatis.</p>
            </section>
          </div>
        )}
      </Dialog>
    </>
  )
}
