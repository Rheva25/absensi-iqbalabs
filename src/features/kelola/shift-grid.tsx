'use client'
import { Copy } from 'lucide-react'
import { useState } from 'react'
import { copyWeekAction, setShiftAction } from '@/app/actions'
import { Dialog } from '@/components/dialog'
import { Button, cx, Notice } from '@/components/ui'
import { LEAVE_TYPES, type LeaveType } from '@/domain/leave'
import type { DayPlan } from '@/domain/schedule'
import { SHIFT_CODES, shiftHours, SHIFTS } from '@/domain/shifts'
import { addDays, dayName, longDate } from '@/domain/time'
import { useAction } from '../use-action'

type Day = { date: string; plan: DayPlan; leave: LeaveType | null }
type Row = { id: string; name: string; days: Day[] }

const look = (d: Day) =>
  d.plan.kind === 'holiday' ? { main: 'Libur', sub: d.plan.name, tone: 'bg-bad-soft text-bad' }
  : d.plan.kind === 'off' ? { main: 'Libur kerja', sub: '', tone: 'text-muted' }
  : d.leave ? { main: LEAVE_TYPES[d.leave], sub: '', tone: 'bg-leave-soft text-leave' }
  : { main: SHIFTS[d.plan.shift].name, sub: shiftHours(d.plan.shift) + (d.plan.onHoliday ? ', piket' : ''), tone: 'bg-accent-soft text-accent' }

export function ShiftGrid({ editable, today, week, department, dates, rows }: { editable: boolean; today: string; week: string; department: string; dates: string[]; rows: Row[] }) {
  const [pick, setPick] = useState<{ row: Row; day: Day } | null>(null)
  const { run, pending, error, clearError } = useAction()
  const close = () => { setPick(null); clearError() }
  const covers = dates.map((_, i) => rows.filter((r) => r.days[i]!.plan.kind === 'work' && !r.days[i]!.leave).length)
  return (
    <>
      {editable && addDays(week, 6) >= today && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Button variant="secondary" disabled={pending} onClick={() => run(() => copyWeekAction(week, department))}><Copy aria-hidden className="size-4" />Salin dari minggu lalu</Button>
          {error && !pick && <p role="alert" className="text-sm font-medium text-bad">{error.message}</p>}
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface" role="region" aria-label="Jadwal mingguan" tabIndex={0}>
        <table className="w-full min-w-[60rem] border-collapse text-sm">
          <thead><tr className="text-left text-muted"><th scope="col" className="sticky left-0 z-10 w-44 bg-surface px-4 py-3 font-semibold">Karyawan</th>
            {dates.map((d) => <th scope="col" key={d} className={cx('px-1.5 py-3 font-semibold', d === today && 'text-accent')}>{dayName(d)} {Number(d.slice(8))}{d === today && <span className="sr-only"> (hari ini)</span>}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-1.5 text-left font-semibold">{r.name}</th>
                {r.days.map((d) => {
                  const v = look(d)
                  const body = <><span className="block font-semibold">{v.main}</span>{v.sub && <span className="tabular line-clamp-1 text-xs font-medium">{v.sub}</span>}</>
                  const box = cx('flex min-h-12 w-full flex-col justify-center rounded-lg px-2 py-1 text-left leading-tight', v.tone)
                  return <td key={d.date} className="p-1 align-middle">{editable && d.date >= today
                    ? <button type="button" onClick={() => setPick({ row: r, day: d })} aria-label={`${r.name}, ${longDate(d.date)}: ${v.main} ${v.sub}. Ubah`} className={cx(box, 'ring-inset transition-shadow duration-150 hover:ring-2 hover:ring-accent')}>{body}</button>
                    : <div className={cx(box, d.date < today && 'opacity-75')}>{body}</div>}</td>
                })}
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t border-line bg-sunken"><th scope="row" className="sticky left-0 z-10 bg-sunken px-4 py-2.5 text-left font-semibold">Orang bertugas</th>{covers.map((n, i) => <td key={dates[i]} className={cx('tabular px-3 py-2.5 font-bold', n === 0 && 'text-muted')}>{n}</td>)}</tr></tfoot>
        </table>
      </div>
      <Dialog open={!!pick} onClose={close} title={pick?.row.name ?? ''}>
        {pick && (
          <div className="space-y-4">
            <p className="text-muted">{longDate(pick.day.date)}. Saat ini: {look(pick.day).main}.</p>
            {pick.day.plan.kind === 'holiday' && <Notice>Tanggal ini hari libur. Memilih shift berarti menjadwalkan piket.</Notice>}
            {pick.day.leave && <Notice tone="warn">Karyawan ini sedang cuti. Mengubah jadwal akan menyesuaikan jumlah hari cutinya.</Notice>}
            <div className="grid gap-2">
              {[...SHIFT_CODES, 'off' as const].map((code) => {
                const on = pick.day.plan.kind === 'work' ? pick.day.plan.shift === code : pick.day.plan.kind === 'off' && code === 'off'
                return <button key={code} type="button" disabled={pending || on} onClick={() => run(() => setShiftAction({ employeeId: pick.row.id, date: pick.day.date, shift: code }), close)}
                  className={cx('flex min-h-12 items-center justify-between rounded-lg border px-4 text-left font-semibold transition-colors duration-150', on ? 'border-accent bg-accent-soft text-accent' : 'border-line hover:bg-sunken')}>
                  {code === 'off' ? 'Libur kerja' : SHIFTS[code].name}<span className="tabular font-medium text-muted">{code === 'off' ? '' : shiftHours(code)}</span></button>
              })}
            </div>
            {error && <div role="alert"><Notice tone="bad">{error.message}</Notice></div>}
          </div>
        )}
      </Dialog>
    </>
  )
}
