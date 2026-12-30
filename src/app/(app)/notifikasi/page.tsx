import type { Metadata } from 'next'
import Link from 'next/link'
import { cx, Empty, PageHeader, Panel } from '@/components/ui'
import { shortDate, timeOf, wibDate } from '@/domain/time'
import { MarkRead } from '@/features/mark-read'
import { listNotifications } from '@/server/services/monitor'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Notifikasi' }

export default async function Notifikasi() {
  const ctx = await requirePage()
  const notes = await listNotifications(ctx)
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifikasi">{notes.some((n) => !n.isRead) && <MarkRead />}</PageHeader>
      <Panel>
        {notes.length ? (
          <ul className="divide-y divide-line">
            {notes.map((n) => (
              <li key={n.id}>
                <Link href={n.href} className="flex gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-sunken sm:px-5">
                  <span className={cx('mt-2 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-accent')}>{!n.isRead && <span className="sr-only">Belum dibaca</span>}</span>
                  <span className="min-w-0 flex-1"><span className={cx('block', !n.isRead && 'font-semibold')}>{n.title}</span><span className="block text-sm text-muted">{n.body}</span></span>
                  <span className="tabular shrink-0 text-right text-sm text-muted">{shortDate(wibDate(n.createdAt))}<span className="block">{timeOf(n.createdAt)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <Empty title="Belum ada notifikasi">Keputusan atas pengajuan Anda akan muncul di sini.</Empty>}
      </Panel>
    </div>
  )
}
