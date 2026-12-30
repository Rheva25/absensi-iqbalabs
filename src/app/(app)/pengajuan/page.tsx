import { Plus } from 'lucide-react'
import type { Metadata } from 'next'
import { RequestBadge } from '@/components/status'
import { Empty, LinkButton, PageHeader, Panel } from '@/components/ui'
import { shortDate, wibDate, yearOf } from '@/domain/time'
import { CancelButton } from '@/features/pengajuan/cancel-button'
import { RequestDetails } from '@/features/pengajuan/request-details'
import { canCancel, leaveBalance, myRequests, requestTitle } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Pengajuan' }

export default async function Pengajuan() {
  const ctx = await requirePage()
  const today = wibDate(ctx.now), year = yearOf(today)
  const [rows, now, next] = await Promise.all([myRequests(ctx), leaveBalance(ctx.db, ctx.me, year), leaveBalance(ctx.db, ctx.me, year + 1)])
  return (
    <>
      <PageHeader title="Pengajuan"><LinkButton href="/pengajuan/baru"><Plus aria-hidden className="size-4" />Buat pengajuan</LinkButton></PageHeader>
      <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-4">
        {[{ y: year, b: now }, { y: year + 1, b: next }].map(({ y, b }) => (
          <div key={y}><dt className="text-sm text-muted">Cuti tahunan {y}</dt><dd><span className="tabular text-lg font-bold">{b.remaining} hari tersisa</span><span className="block text-sm text-muted">{b.used} terpakai, {b.reserved} dicadangkan dari {b.quota}</span></dd></div>
        ))}
      </dl>
      <Panel>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-4 sm:px-5">
                <div className="min-w-0 flex-1 basis-72"><p className="mb-1 font-semibold">{requestTitle(r)}</p><RequestDetails row={r} /></div>
                <div className="flex items-center gap-2 sm:flex-col sm:items-end"><RequestBadge status={r.status} /><span className="text-sm text-muted">Dikirim {shortDate(wibDate(r.createdAt))}</span>{canCancel(ctx.me, r, today) && <CancelButton id={r.id} title={requestTitle(r)} />}</div>
              </li>
            ))}
          </ul>
        ) : <Empty title="Belum ada pengajuan">Cuti, izin, koreksi absen, dan lembur yang Anda ajukan muncul di sini.</Empty>}
      </Panel>
    </>
  )
}
