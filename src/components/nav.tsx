'use client'
import { BarChart3, CalendarDays, CalendarOff, ClipboardCheck, FileText, History, House, LayoutGrid, Settings, ShieldCheck, TableProperties, Users, Activity } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Role } from '@/domain/approval'
import { cx } from './ui'

type Item = { href: string; label: string; short?: string; Icon: typeof House }
const I = {
  beranda: { href: '/beranda', label: 'Beranda', Icon: House },
  jadwal: { href: '/jadwal', label: 'Jadwal saya', short: 'Jadwal', Icon: CalendarDays },
  pengajuan: { href: '/pengajuan', label: 'Pengajuan', Icon: FileText },
  riwayat: { href: '/riwayat', label: 'Riwayat', Icon: History },
  pantau: { href: '/pantau', label: 'Pantau', Icon: Activity },
  persetujuan: { href: '/persetujuan', label: 'Persetujuan', Icon: ClipboardCheck },
  jadwalTim: { href: '/jadwal-tim', label: 'Jadwal tim', Icon: TableProperties },
  laporan: { href: '/laporan', label: 'Laporan', Icon: BarChart3 },
  libur: { href: '/libur', label: 'Hari libur', Icon: CalendarOff },
  karyawan: { href: '/karyawan', label: 'Karyawan', Icon: Users },
  pengaturan: { href: '/pengaturan', label: 'Pengaturan', Icon: Settings },
  audit: { href: '/audit', label: 'Log audit', Icon: ShieldCheck },
  menu: { href: '/menu', label: 'Menu lain', short: 'Lainnya', Icon: LayoutGrid },
} satisfies Record<string, Item>

const own = [I.beranda, I.jadwal, I.pengajuan, I.riwayat]
export const NAV: Record<Role, { groups: { title: string; items: Item[] }[]; bottom: Item[] }> = {
  karyawan: { groups: [{ title: 'Saya', items: own }], bottom: own },
  atasan: {
    groups: [{ title: 'Saya', items: own }, { title: 'Tim', items: [I.pantau, I.persetujuan, I.jadwalTim, I.laporan] }],
    bottom: [I.beranda, I.pantau, I.persetujuan, I.pengajuan, I.menu],
  },
  hr: {
    groups: [
      { title: 'Saya', items: own },
      { title: 'Perusahaan', items: [I.pantau, I.persetujuan, I.jadwalTim, I.laporan] },
      { title: 'Kelola', items: [I.libur, I.karyawan, I.pengaturan, I.audit] },
    ],
    bottom: [I.beranda, I.pantau, I.persetujuan, I.laporan, I.menu],
  },
}

const useActive = () => {
  const path = usePathname()
  return (href: string) => path === href || path.startsWith(`${href}/`)
}
const Count = ({ n }: { n: number }) => (n ? <span className="tabular ml-auto rounded-md bg-sky-300 px-1.5 py-0.5 text-xs font-bold text-slate-900">{n}<span className="sr-only"> menunggu</span></span> : null)

export function Sidebar({ role, waiting }: { role: Role; waiting: number }) {
  const active = useActive()
  return (
    <nav aria-label="Utama" className="no-print fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto bg-nav px-3 py-5 text-nav-ink lg:flex">
      <Link href="/beranda" className="mb-6 flex min-h-11 items-center gap-2.5 px-3 font-bold"><Mark />Absensi IqbalLabs</Link>
      {NAV[role].groups.map((g) => (
        <div key={g.title} className="mb-5">
          <p className="mb-1 px-3 text-xs font-semibold text-nav-muted">{g.title}</p>
          <ul>
            {g.items.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} aria-current={active(href) ? 'page' : undefined} className={cx('flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150', active(href) ? 'bg-nav-active text-white' : 'text-nav-ink hover:bg-white/8')}>
                  <Icon aria-hidden className="size-[1.125rem] shrink-0" />{label}{href === '/persetujuan' && <Count n={waiting} />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function BottomNav({ role, waiting }: { role: Role; waiting: number }) {
  const active = useActive()
  const items = NAV[role].bottom
  const known = items.some((i) => active(i.href))
  return (
    <nav aria-label="Utama" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label, Icon, ...rest }) => {
          const on = active(href) || (href === '/menu' && !known)
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link href={href} aria-current={on ? 'page' : undefined} className={cx('relative flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors duration-150', on ? 'text-accent' : 'text-muted')}>
                <span className={cx('absolute top-0 h-0.5 w-10 rounded-full', on && 'bg-accent')} />
                <span className="relative"><Icon aria-hidden className="size-5" />{href === '/persetujuan' && waiting > 0 && <span className="tabular absolute -right-3 -top-2 rounded-full bg-bad px-1.5 text-[0.6875rem] font-bold leading-4 text-surface">{waiting}<span className="sr-only"> menunggu</span></span>}</span>
                <span className="max-w-full truncate px-0.5">{'short' in rest && rest.short ? rest.short : label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cx('size-7 shrink-0', className)}>
      <rect width="32" height="32" rx="8" fill="#0369a1" />
      <path d="M6 16h20" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
      <path d="M10 16h9" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="10" cy="16" r="3.5" fill="#0369a1" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}
