import { Bell } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { AccountMenu } from '@/components/account-menu'
import { BottomNav, Mark, Sidebar } from '@/components/nav'
import { shortDate, timeOf, wibDate } from '@/domain/time'
import { PageCacher } from '@/features/offline/pages'
import { AppProvider, OfflineBanner } from '@/features/offline/provider'
import { COMPANY } from '@/server/seed-data'
import { listNotifications, pendingReviews } from '@/server/services/monitor'
import { inbox } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requirePage()
  const { me } = ctx
  const [notes, waiting] = await Promise.all([
    listNotifications(ctx, 100),
    me.role === 'karyawan' ? 0 : Promise.all([inbox(ctx), pendingReviews(ctx)]).then(([a, b]) => a.length + b.length),
  ])
  const unread = notes.filter((n) => !n.isRead).length
  return (
    <AppProvider roomId={ctx.room.id} employeeId={me.id} key={`${ctx.room.id}-${me.id}`}>
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold">Langsung ke isi</a>
      <Sidebar role={me.role} waiting={waiting} />
      <div className="lg:pl-60 print:pl-0">
        <OfflineBanner renderedAt={`${shortDate(wibDate(ctx.now))} pukul ${timeOf(ctx.now)}`} />
        <Suspense><PageCacher /></Suspense>
        <header className="no-print border-b border-line bg-surface pt-[env(safe-area-inset-top)] lg:bg-bg">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link href="/beranda" className="flex min-h-11 items-center gap-2.5 font-bold lg:hidden"><Mark /><span>Absensi</span></Link>
            <p className="hidden text-sm text-muted lg:block">{COMPANY}, data fiktif untuk demo</p>
            <div className="flex items-center gap-1">
              <Link href="/notifikasi" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'} className="relative inline-flex size-11 items-center justify-center rounded-lg hover:bg-sunken">
                <Bell aria-hidden className="size-5" />
                {unread > 0 && <span aria-hidden className="tabular absolute right-1 top-1 min-w-4.5 rounded-full bg-bad px-1 text-center text-[0.6875rem] font-bold leading-4.5 text-surface">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              <AccountMenu me={{ id: me.id, name: me.name, role: me.role }} />
            </div>
          </div>
        </header>
        <main id="isi" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8 print:max-w-none print:p-0">{children}</main>
      </div>
      <BottomNav role={me.role} waiting={waiting} />
    </AppProvider>
  )
}
