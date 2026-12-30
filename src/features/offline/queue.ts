import { openDB, type DBSchema } from 'idb'
import type { AttendanceRecord, EventType } from '@/domain/attendance'

export type QueuedEvent = {
  id: string; roomId: string; employeeId: string; type: EventType; at: number
  locationMode: 'gps' | 'sim_kantor' | 'sim_luar' | 'none'; lat?: number | null; lng?: number | null
  reason?: string | null; photo?: string | null
  state: 'menunggu' | 'ditolak'; message?: string
}
interface Schema extends DBSchema { antrean: { key: string; value: QueuedEvent } }

const store = () => openDB<Schema>('absensi', 1, { upgrade: (db) => void db.createObjectStore('antrean', { keyPath: 'id' }) })

export const allEvents = async () => (await (await store()).getAll('antrean')).sort((a, b) => a.at - b.at)
export const putEvent = async (event: QueuedEvent) => void (await (await store()).put('antrean', event))
export const removeEvent = async (id: string) => (await store()).delete('antrean', id)
export const clearEvents = async () => (await store()).clear('antrean')

export type SendResult = { kind: 'ok' } | { kind: 'ditolak'; message: string; field?: string } | { kind: 'gagal' }

/** `gagal` berarti belum pasti sampai, jadi aman dikirim ulang dengan ID yang sama. */
export async function sendEvent(event: Omit<QueuedEvent, 'state' | 'message'>, offline: boolean): Promise<SendResult> {
  const { roomId: _room, at, ...body } = event
  try {
    const response = await fetch('/api/absen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ ...body, offlineAt: offline ? at : null }),
    })
    if (response.ok) return { kind: 'ok' }
    if (response.status >= 500 || response.status === 429) return { kind: 'gagal' }
    const data = (await response.json().catch(() => null)) as { message?: string; field?: string } | null
    // Aplikasi selalu menjawab dengan JSON. Selain itu berarti dicegat jaringan atau penyaring hosting, jadi dicoba lagi.
    if (!data?.message) return { kind: 'gagal' }
    return { kind: 'ditolak', message: data.message, field: data.field }
  } catch {
    return { kind: 'gagal' }
  }
}

const COLUMN = { in: 'checkIn', break_start: 'breakStart', break_end: 'breakEnd', out: 'checkOut' } as const
/** Menampilkan absen yang masih di antrean seolah sudah tercatat, dengan penanda terpisah di antarmuka. */
export function withQueued(record: AttendanceRecord | null, queued: QueuedEvent[]): AttendanceRecord | null {
  if (!queued.length) return record
  const next = { ...(record ?? { checkIn: null, breakStart: null, breakEnd: null, checkOut: null }) }
  for (const e of queued) next[COLUMN[e.type]] ??= e.at
  return next
}
