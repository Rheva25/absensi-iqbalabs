'use client'
import { useId, useState } from 'react'
import { dayName, shortDate } from '@/domain/time'
import { cx } from './ui'

export type TrendPoint = { date: string; onTime: number; late: number; absent: number }
const SERIES = [
  { key: 'onTime', label: 'Tepat waktu', fill: 'bg-chart-ok' },
  { key: 'late', label: 'Terlambat', fill: 'bg-chart-late' },
  { key: 'absent', label: 'Alpa', fill: 'bg-chart-absent' },
] as const

/** Kolom bertumpuk 30 hari. Tiap kolom bisa disorot dengan tetikus atau tombol panah. */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const id = useId()
  const total = (p: TrendPoint) => p.onTime + p.late + p.absent
  const peak = Math.max(1, ...points.map(total))
  const step = peak <= 8 ? 2 : peak <= 20 ? 5 : 10
  const top = Math.ceil(peak / step) * step
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step)
  const shown = active === null ? null : points[active]!
  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">{SERIES.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className={cx('size-3 rounded-sm', s.fill)} />{s.label}</li>)}</ul>
      <div className="relative pl-7">
        <div aria-hidden className="absolute inset-x-0 top-0 h-44">
          {ticks.map((t) => <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}><span className="tabular w-5 text-right text-xs text-muted">{t}</span><span className="ml-2 h-px flex-1 bg-line" /></div>)}
        </div>
        <div role="group" aria-label="Kehadiran 30 hari terakhir. Gunakan tombol panah untuk membaca tiap hari." tabIndex={0} aria-describedby={id}
          className="relative ml-1 flex h-44 items-end gap-0.5"
          onMouseLeave={() => setActive(null)} onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
            e.preventDefault()
            setActive((a) => Math.min(points.length - 1, Math.max(0, a === null ? points.length - 1 : a + (e.key === 'ArrowRight' ? 1 : -1))))
          }}>
          {points.map((p, i) => (
            <div key={p.date} className={cx('flex h-full flex-1 flex-col justify-end gap-0.5 rounded-t-sm', active === i && 'bg-sunken')} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}>
              {[...SERIES].reverse().map((s, k, all) => p[s.key] > 0 && <div key={s.key} className={cx('mx-auto w-full max-w-5', s.fill, !all.slice(0, k).some((x) => p[x.key] > 0) && 'rounded-t')} style={{ height: `${(p[s.key] / top) * 100}%` }} />)}
            </div>
          ))}
          {shown && active !== null && (
            <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-lg bg-nav px-3 py-2 text-sm text-nav-ink shadow-lg ring-1 ring-white/10" style={active < points.length / 2 ? { left: `calc(${((active + 1) / points.length) * 100}% + 6px)` } : { right: `calc(${((points.length - active) / points.length) * 100}% + 6px)` }}>
              <p className="font-semibold">{dayName(shown.date)}, {shortDate(shown.date)}</p>
              {SERIES.map((s) => <p key={s.key} className="tabular flex items-center gap-2"><span aria-hidden className={cx('size-2.5 rounded-sm', s.fill)} />{s.label}<span className="ml-auto font-bold">{shown[s.key]}</span></p>)}
            </div>
          )}
        </div>
        <div aria-hidden className="tabular relative ml-1 mt-2 h-5 text-xs text-muted">{points.map((p, i) => i % 7 === 1 && <span key={p.date} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / points.length) * 100}%` }}>{shortDate(p.date)}</span>)}</div>
      </div>
      <p id={id} aria-live="polite" className="sr-only">{shown ? `${dayName(shown.date)} ${shortDate(shown.date)}: ${shown.onTime} tepat waktu, ${shown.late} terlambat, ${shown.absent} alpa` : ''}</p>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 items-center font-semibold text-accent">Lihat sebagai tabel</summary>
        <div className="max-h-72 overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Tabel tren kehadiran">
          <table className="tabular w-full text-left"><thead className="sticky top-0 bg-sunken"><tr><th className="px-3 py-2">Tanggal</th>{SERIES.map((s) => <th key={s.key} className="px-3 py-2 text-right">{s.label}</th>)}</tr></thead>
            <tbody>{[...points].reverse().map((p) => <tr key={p.date} className="border-t border-line"><td className="px-3 py-1.5">{shortDate(p.date)}</td>{SERIES.map((s) => <td key={s.key} className="px-3 py-1.5 text-right">{p[s.key]}</td>)}</tr>)}</tbody></table>
        </div>
      </details>
    </div>
  )
}
