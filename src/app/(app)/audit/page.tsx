import type { Metadata } from 'next'
import { Empty, LinkButton, PageHeader, Panel } from '@/components/ui'
import { shortDate, timeOf, wibDate } from '@/domain/time'
import { listEmployees } from '@/server/planner'
import { listAudit } from '@/server/services/monitor'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Log audit' }
const PAGE = 40

const pretty = (json: string | null): string => {
  if (!json) return ''
  return Object.entries(JSON.parse(json) as Record<string, unknown>).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${String(v)}`).join(', ')
}

export default async function Audit({ searchParams }: { searchParams: Promise<{ sebelum?: string }> }) {
  const ctx = await requirePage('hr')
  const cursor = Number((await searchParams).sebelum)
  const rows = await listAudit(ctx, Number.isInteger(cursor) && cursor > 0 ? cursor : undefined, PAGE + 1)
  const names = new Map((await listEmployees(ctx.db, ctx.room.id)).map((p) => [p.id, p.name]))
  const shown = rows.slice(0, PAGE)
  return (
    <>
      <PageHeader title="Log audit" note="Setiap perubahan tercatat otomatis dan tidak bisa diubah dari aplikasi." />
      <Panel>
        {shown.length ? (
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.id} className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[8rem_11rem_1fr] sm:px-5">
                <span className="tabular text-muted">{shortDate(wibDate(r.at))}, {timeOf(r.at)}</span>
                <span className="font-semibold">{names.get(r.actorId) ?? r.actorId}</span>
                <span className="min-w-0">
                  {r.summary}
                  {(r.before || r.after) && (
                    <details className="mt-0.5"><summary className="inline-flex min-h-8 items-center font-semibold text-accent">Rincian perubahan</summary>
                      <dl className="mt-1 space-y-1 break-words rounded-lg bg-sunken px-3 py-2">{r.before && <div><dt className="inline text-muted">Sebelum: </dt><dd className="inline">{pretty(r.before)}</dd></div>}{r.after && <div><dt className="inline text-muted">Sesudah: </dt><dd className="inline">{pretty(r.after)}</dd></div>}</dl>
                    </details>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : <Empty title="Tidak ada catatan lain" />}
      </Panel>
      {rows.length > PAGE && <LinkButton variant="secondary" className="mt-4" href={`/audit?sebelum=${shown.at(-1)!.id}`}>Catatan sebelumnya</LinkButton>}
    </>
  )
}
