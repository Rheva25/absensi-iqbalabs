import { CameraOff, ChevronRight, CloudUpload, MapPinOff, PencilLine } from 'lucide-react'
import Link from 'next/link'
import { dayName, shortDate, timeOf } from '@/domain/time'
import type { DayCell } from '@/server/planner'
import { GarisHari, RowAxis } from './garis-hari'
import { DayBadge, ReviewBadge } from './status'

export function RecordFlags({ record }: { record: DayCell['record'] }) {
  if (!record) return null
  const flags = [
    record.outside && { Icon: MapPinOff, label: 'Di luar kantor' }, record.offline && { Icon: CloudUpload, label: 'Absen offline' },
    record.noPhoto && { Icon: CameraOff, label: 'Tanpa foto' }, record.corrected && { Icon: PencilLine, label: 'Dikoreksi' },
  ].filter((f) => !!f)
  return <>{flags.map(({ Icon, label }) => <span key={label} className="inline-flex items-center gap-1 text-xs text-muted"><Icon aria-hidden className="size-3.5" />{label}</span>)}</>
}

export function DayList({ days, now, hrefFor }: { days: DayCell[]; now: number; hrefFor: (date: string) => string }) {
  return (
    <div>
      <div className="hidden grid-cols-[8.5rem_1fr_7rem_10rem_1.25rem] gap-x-5 border-b border-line px-5 pt-3 pb-1 md:grid"><span /><RowAxis /></div>
      <ul className="divide-y divide-line">
        {days.map((c) => (
          <li key={c.date}>
            <Link href={hrefFor(c.date)} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5 px-4 py-3 transition-colors duration-150 hover:bg-sunken md:grid-cols-[8.5rem_1fr_7rem_10rem_1.25rem] md:px-5">
              <span className="text-sm font-semibold">{dayName(c.date)}, {shortDate(c.date)}</span>
              <span className="order-3 col-span-2 md:order-none md:col-span-1"><GarisHari {...c} now={now} /></span>
              <span className="tabular order-4 text-sm text-muted md:order-none">{c.record?.checkIn ? `${timeOf(c.record.checkIn)}–${c.record.checkOut ? timeOf(c.record.checkOut) : '…'}` : ''}</span>
              <span className="flex flex-wrap items-center justify-end gap-1.5 md:justify-start"><DayBadge result={c.result} />{c.record && <ReviewBadge review={c.record.review} />}</span>
              <ChevronRight aria-hidden className="hidden size-4 text-muted md:block" />
              {(c.record?.outside || c.record?.offline || c.record?.corrected) && <span className="order-5 flex flex-wrap justify-end gap-x-3 gap-y-1 md:order-none md:col-span-3 md:col-start-2 md:justify-start"><RecordFlags record={{ ...c.record, noPhoto: false }} /></span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
