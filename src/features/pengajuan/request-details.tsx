import { Paperclip } from 'lucide-react'
import { dateRange, duration, longDate, MINUTE, timeOf } from '@/domain/time'
import type { RequestRow } from '@/server/services/requests'


/** Rincian yang sama dipakai di daftar pengaju dan kotak persetujuan. */
export function RequestDetails({ row }: { row: RequestRow }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="tabular font-medium">
        {row.kind === 'cuti' && <>{dateRange(row.startDate, row.endDate)}, {row.days} hari kerja</>}
        {row.kind === 'koreksi' && <>{longDate(row.startDate)}: masuk {timeOf(row.startAt!)}, pulang {timeOf(row.endAt!)}</>}
        {row.kind === 'lembur' && <>{longDate(row.startDate)}: {timeOf(row.startAt!)}–{timeOf(row.endAt!)} ({duration(Math.round((row.endAt! - row.startAt!) / MINUTE))})</>}
      </p>
      <p className="text-muted">{row.reason}</p>
      {row.attachmentId && <a href={`/api/file/${row.attachmentId}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-accent"><Paperclip aria-hidden className="size-4" />Buka lampiran</a>}
      {row.note && <p>Catatan penyetuju: <span className="font-medium">{row.note}</span></p>}
    </div>
  )
}
