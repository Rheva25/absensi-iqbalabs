import { Ban, CalendarOff, CircleAlert, CircleCheck, CircleDashed, CircleX, Clock, HeartPulse, Hourglass, LogOut, Palmtree, ShieldAlert, TicketCheck } from 'lucide-react'
import { REQUEST_STATUS_LABEL, type RequestStatus } from '@/domain/approval'
import type { DayResult, DayStatus } from '@/domain/attendance'
import { duration } from '@/domain/time'
import { Badge, type Tone } from './ui'

export const DAY_STATUS: Record<DayStatus, { label: string; tone: Tone; Icon: typeof Clock }> = {
  hadir: { label: 'Hadir', tone: 'good', Icon: CircleCheck },
  terlambat: { label: 'Terlambat', tone: 'warn', Icon: Clock },
  pulang_cepat: { label: 'Pulang cepat', tone: 'warn', Icon: LogOut },
  tidak_lengkap: { label: 'Tidak lengkap', tone: 'warn', Icon: CircleAlert },
  cuti: { label: 'Cuti', tone: 'leave', Icon: Palmtree },
  sakit: { label: 'Sakit', tone: 'leave', Icon: HeartPulse },
  izin: { label: 'Izin', tone: 'leave', Icon: TicketCheck },
  libur: { label: 'Libur', tone: 'plain', Icon: CalendarOff },
  alpa: { label: 'Alpa', tone: 'bad', Icon: CircleX },
  belum: { label: 'Belum absen', tone: 'plain', Icon: CircleDashed },
  off: { label: 'Tidak ada jadwal', tone: 'plain', Icon: CalendarOff },
}

export function DayBadge({ result }: { result: DayResult }) {
  const { label, tone, Icon } = DAY_STATUS[result.status]
  const extra = result.status === 'terlambat' ? ` ${duration(result.lateMin)}` : result.status === 'pulang_cepat' ? ` ${duration(result.earlyMin)}` : ''
  return <Badge tone={tone} icon={<Icon aria-hidden />}>{label}{extra}</Badge>
}

const REQUEST: Record<RequestStatus, { tone: Tone; Icon: typeof Clock }> = {
  pending_manager: { tone: 'accent', Icon: Hourglass }, pending_hr: { tone: 'accent', Icon: Hourglass },
  approved: { tone: 'good', Icon: CircleCheck }, rejected: { tone: 'bad', Icon: CircleX }, cancelled: { tone: 'plain', Icon: Ban },
}
export function RequestBadge({ status }: { status: RequestStatus }) {
  const { tone, Icon } = REQUEST[status]
  return <Badge tone={tone} icon={<Icon aria-hidden />}>{REQUEST_STATUS_LABEL[status]}</Badge>
}
export function ReviewBadge({ review }: { review: string }) {
  if (review === 'pending') return <Badge tone="warn" icon={<ShieldAlert aria-hidden />}>Perlu ditinjau</Badge>
  if (review === 'invalid') return <Badge tone="bad" icon={<CircleX aria-hidden />}>Tidak sah</Badge>
  return null
}
