import { Download } from 'lucide-react'
import type { Metadata } from 'next'
import { FilterSelect } from '@/components/filter'
import { Empty, PageHeader } from '@/components/ui'
import { DEPARTMENTS, departmentName } from '@/domain/departments'
import { monthName, shortDate, wibDate } from '@/domain/time'
import { PrintButton } from '@/features/print-button'
import { COMPANY } from '@/server/seed-data'
import { availableMonths, monthRecap, pickMonth, type RecapRow } from '@/server/services/monitor'
import { requirePage } from '@/server/session'
import { buttonClass } from '@/components/ui'

export const metadata: Metadata = { title: 'Laporan' }

const hours = (min: number) => (min / 60).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const COLS: { label: string; value: (r: RecapRow) => number; show?: (n: number) => string; alert?: boolean }[] = [
  { label: 'Hari kerja', value: (r) => r.workdays }, { label: 'Hadir', value: (r) => r.present },
  { label: 'Terlambat', value: (r) => r.late }, { label: 'Menit terlambat', value: (r) => r.lateMin }, { label: 'Pulang cepat', value: (r) => r.early }, { label: 'Tidak lengkap', value: (r) => r.incomplete },
  { label: 'Cuti', value: (r) => r.leave }, { label: 'Sakit', value: (r) => r.sick }, { label: 'Izin', value: (r) => r.permit }, { label: 'Alpa', value: (r) => r.absent, alert: true },
  { label: 'Jam kerja', value: (r) => r.workedMin, show: hours }, { label: 'Jam lembur', value: (r) => r.overtimeMin, show: hours },
]

export default async function Laporan({ searchParams }: { searchParams: Promise<{ bulan?: string; departemen?: string }> }) {
  const ctx = await requirePage('atasan', 'hr')
  const query = await searchParams
  const month = pickMonth(query.bulan, ctx.now)
  const department = ctx.me.role === 'hr' && query.departemen && query.departemen in DEPARTMENTS ? query.departemen : ''
  const rows = await monthRecap(ctx, month, department || null)
  const today = wibDate(ctx.now)
  const groups = Object.keys(DEPARTMENTS).map((d) => ({ d, rows: rows.filter((r) => r.person.department === d) })).filter((g) => g.rows.length)
  const sum = (list: RecapRow[], c: (typeof COLS)[number]) => list.reduce((n, r) => n + c.value(r), 0)
  const fmt = (c: (typeof COLS)[number], n: number) => (c.show ? c.show(n) : n.toLocaleString('id-ID'))
  return (
    <>
      <PageHeader title={`Rekap absensi ${monthName(month)}`} note={`${COMPANY}${month === today.slice(0, 7) ? `, sampai ${shortDate(today)}` : ''}. Hari yang belum absen tidak dihitung.`}>
        <FilterSelect name="bulan" label="Bulan" value={month} options={[...new Set([month, ...availableMonths(ctx.now)])].map((m) => ({ value: m, label: monthName(m) }))} />
        {ctx.me.role === 'hr' && <FilterSelect name="departemen" label="Departemen" value={department} options={[{ value: '', label: 'Semua departemen' }, ...Object.entries(DEPARTMENTS).map(([value, label]) => ({ value, label }))]} />}
        <a className={buttonClass('secondary')} href={`/api/laporan?bulan=${month}${department ? `&departemen=${department}` : ''}`} download><Download aria-hidden className="size-4" />CSV</a>
        <PrintButton />
      </PageHeader>
      {rows.length ? (
        <div className="relative overflow-x-auto rounded-xl border border-line bg-surface print:overflow-visible print:border-0" role="region" aria-label="Rekap absensi" tabIndex={0}>
          <table className="tabular w-full min-w-[68rem] border-collapse text-sm print:min-w-0 print:text-[9pt]">
            <thead><tr className="text-left text-muted"><th scope="col" className="sticky left-0 bg-surface px-4 py-3 font-semibold">Karyawan</th>{COLS.map((c) => <th scope="col" key={c.label} className="px-3 py-3 text-right font-semibold">{c.label}</th>)}</tr></thead>
            {groups.map((g) => (
              <tbody key={g.d}>
                <tr className="bg-sunken"><th scope="rowgroup" className="sticky left-0 bg-sunken px-4 py-2 text-left font-bold">{departmentName(g.d)}</th>{COLS.map((c) => <td key={c.label} className="px-3 py-2 text-right font-bold">{fmt(c, sum(g.rows, c))}</td>)}</tr>
                {g.rows.map((r) => (
                  <tr key={r.person.id} className="border-t border-line"><th scope="row" className="sticky left-0 whitespace-nowrap bg-surface px-4 py-2.5 text-left font-medium">{r.person.name}</th>
                    {COLS.map((c) => { const n = c.value(r); return <td key={c.label} className={`px-3 py-2.5 text-right ${n === 0 ? 'text-muted' : c.alert ? 'font-bold text-bad' : ''}`}>{fmt(c, n)}</td> })}</tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      ) : <Empty title="Belum ada data pada bulan ini" />}
    </>
  )
}
