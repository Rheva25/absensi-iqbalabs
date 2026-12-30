import type { AttendanceRecord, DayResult } from '@/domain/attendance'
import type { DayPlan } from '@/domain/schedule'
import { shiftHours, SHIFTS, shiftWindow } from '@/domain/shifts'
import { atWib, HOUR, timeOf } from '@/domain/time'
import { DAY_STATUS } from './status'
import { cx } from './ui'

type Props = {
  date: string
  plan: DayPlan
  record: AttendanceRecord | null
  result: DayResult
  now: number
  /** `penuh`: satu hari dengan label jam. `baris`: sumbu 05.00–07.00 yang sama untuk semua orang. */
  size?: 'penuh' | 'baris'
}

export const ROW_AXIS = [5 * 60, 31 * 60] as const
export const ROW_TICKS = [6, 12, 18, 24, 30]

/** Hari kerja sebagai satu garis waktu: rentang shift, keterlambatan, kerja, istirahat, dan pulang. */
export function GarisHari({ date, plan, record, result, now, size = 'baris' }: Props) {
  const full = size === 'penuh'
  const shift = plan.kind === 'work' ? shiftWindow(date, plan.shift) : null
  const r = record?.checkIn ? record : null

  let from = atWib(date, ROW_AXIS[0]), to = atWib(date, ROW_AXIS[1])
  if (full) {
    const base = shift ?? { start: atWib(date, 8 * 60), end: atWib(date, 17 * 60) }
    from = Math.min(base.start - HOUR, r?.checkIn ? r.checkIn - HOUR / 2 : Infinity)
    to = Math.max(base.end + HOUR, r?.checkOut ? r.checkOut + HOUR / 2 : 0)
  }
  const pct = (ms: number) => Math.min(100, Math.max(0, ((ms - from) / (to - from)) * 100))
  const span = (a: number, b: number) => ({ left: `${pct(a)}%`, width: `${Math.max(0, pct(b) - pct(a))}%` })

  const stillWorking = r && !r.checkOut && result.status !== 'tidak_lengkap'
  const workEnd = r ? (r.checkOut ?? (stillWorking ? Math.max(now, r.checkIn!) : r.checkIn!)) : 0
  const pieces: [number, number][] = !r ? [] : r.breakStart
    ? [[r.checkIn!, r.breakStart], ...(r.breakEnd ? [[r.breakEnd, workEnd] as [number, number]] : [])]
    : [[r.checkIn!, workEnd]]

  const label = [
    DAY_STATUS[result.status].label,
    plan.kind === 'work' ? `shift ${SHIFTS[plan.shift].name} ${shiftHours(plan.shift)}` : plan.kind === 'holiday' ? plan.name : '',
    r ? `masuk ${timeOf(r.checkIn!)}` : '',
    r?.breakStart ? `istirahat ${timeOf(r.breakStart)}${r.breakEnd ? ` sampai ${timeOf(r.breakEnd)}` : ''}` : '',
    r?.checkOut ? `pulang ${timeOf(r.checkOut)}` : '',
  ].filter(Boolean).join(', ')

  const thick = full ? 'h-3' : 'h-2'
  const dot = cx('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent', full ? 'size-5' : 'size-3')
  const isNow = now >= from && now <= to
  return (
    <div role="img" aria-label={label}>
      <div className={cx('relative', full ? 'h-8' : 'h-5')}>
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
        {shift && <div className={cx('absolute top-1/2 -translate-y-1/2 rounded-full bg-accent-soft ring-1 ring-inset ring-line', thick)} style={span(shift.start, shift.end)} />}
        {shift && r && result.lateMin > 0 && <div className={cx('hatch absolute top-1/2 -translate-y-1/2 rounded-l-full', thick)} style={span(shift.start, r.checkIn!)} />}
        {pieces.map(([a, b], i) => <div key={i} className={cx('absolute top-1/2 -translate-y-1/2 rounded-full bg-accent', thick)} style={span(a, b)} />)}
        {isNow && <div className={cx('absolute top-0 w-0.5 -translate-x-1/2 bg-ink', full ? 'h-8' : 'h-5')} style={{ left: `${pct(now)}%` }} />}
        {r && <span className={cx(dot, 'bg-surface')} style={{ left: `${pct(r.checkIn!)}%` }} />}
        {r?.checkOut && <span className={cx(dot, 'bg-accent')} style={{ left: `${pct(r.checkOut)}%` }} />}
      </div>
      {full && shift && (
        <div aria-hidden className="tabular relative h-6 text-sm text-muted">
          <span className="absolute -translate-x-1/2" style={{ left: `${Math.max(6, pct(shift.start))}%` }}>{timeOf(shift.start)}</span>
          <span className="absolute -translate-x-1/2" style={{ left: `${Math.min(94, pct(shift.end))}%` }}>{timeOf(shift.end)}</span>
        </div>
      )}
    </div>
  )
}

export function RowAxis() {
  const pos = (h: number) => `${((h * 60 - ROW_AXIS[0]) / (ROW_AXIS[1] - ROW_AXIS[0])) * 100}%`
  return (
    <div aria-hidden className="tabular relative h-5 text-xs text-muted">
      {ROW_TICKS.map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: pos(h) }}>{String(h % 24).padStart(2, '0')}</span>)}
    </div>
  )
}
