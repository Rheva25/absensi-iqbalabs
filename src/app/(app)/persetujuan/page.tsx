import type { Metadata } from 'next'
import { RecordFlags } from '@/components/day-list'
import { GarisHari } from '@/components/garis-hari'
import { Avatar, Empty, PageHeader, Panel } from '@/components/ui'
import { longDate } from '@/domain/time'
import { Inbox } from '@/features/pengajuan/inbox'
import { RequestDetails } from '@/features/pengajuan/request-details'
import { ReviewForm } from '@/features/review-form'
import { eachDay, pendingReviews } from '@/server/services/monitor'
import { inbox, requestTitle } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Persetujuan' }

export default async function Persetujuan() {
  const ctx = await requirePage('atasan', 'hr')
  const [items, reviews] = await Promise.all([inbox(ctx), pendingReviews(ctx)])
  const cells = await eachDay(ctx, reviews)
  return (
    <>
      <PageHeader title="Persetujuan" note={ctx.me.role === 'atasan' ? 'Pengajuan dari tim Anda. Cuti yang Anda setujui diteruskan ke HR.' : 'Cuti yang sudah disetujui atasan, serta pengajuan dari atasan dan HR lain.'} />
      <Panel title={`Pengajuan (${items.length})`} className="mb-8">
        {items.length
          ? <Inbox items={items.map((i) => ({ id: i.row.id, name: i.person.name, position: i.person.position, title: requestTitle(i.row), warnings: i.warnings, details: <RequestDetails row={i.row} /> }))} />
          : <Empty title="Semua pengajuan sudah diputuskan">Pengajuan baru akan muncul di sini dan di notifikasi.</Empty>}
      </Panel>
      <Panel title={`Absen perlu ditinjau (${reviews.length})`}>
        {reviews.length ? (
          <ul className="divide-y divide-line">
            {reviews.map(({ row, person }, i) => (
              <li key={person.id + row.workDate} className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[1fr_22rem]">
                <div>
                  <div className="flex items-center gap-3"><Avatar name={person.name} /><div className="text-sm"><p className="font-semibold">{person.name}</p><p className="text-muted">{longDate(row.workDate)}</p></div></div>
                  <div className="my-2"><GarisHari {...cells[i]!} now={ctx.now} /></div>
                  <div className="flex flex-wrap gap-3"><RecordFlags record={row} /></div>
                  {row.reason && <p className="mt-1.5 text-sm">Alasan: {row.reason}</p>}
                </div>
                <ReviewForm employeeId={person.id} date={row.workDate} />
              </li>
            ))}
          </ul>
        ) : <Empty title="Tidak ada absen yang perlu ditinjau">Absen di luar kantor atau saat offline akan muncul di sini.</Empty>}
      </Panel>
    </>
  )
}
