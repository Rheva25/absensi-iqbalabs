import { UserError } from '@/server/errors'
import { allow } from '@/server/rate-limit'
import { eventInput, recordEvent } from '@/server/services/attendance'
import { readSession } from '@/server/session'

const reply = (status: number, message: string, field?: string) => Response.json({ ok: false, message, field }, { status })

/** Permintaan harus berasal dari situs ini sendiri. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  if (origin === process.env.APP_ORIGIN) return true
  return process.env.NODE_ENV !== 'production' && new URL(origin).host === request.headers.get('host')
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply(403, 'Asal permintaan tidak dikenal.')
  if (Number(request.headers.get('content-length') ?? 0) > 1_600_000) return reply(413, 'Foto terlalu besar.')
  const session = await readSession()
  if (session.state !== 'ok') return reply(401, 'Ruang demo Anda sudah berakhir.')
  if (!allow(`absen:${session.ctx.room.id}`, 60, 60_000)) return reply(429, 'Terlalu banyak permintaan. Tunggu sebentar.')
  const input = eventInput.safeParse(await request.json().catch(() => null))
  if (!input.success) return reply(400, 'Data absen tidak lengkap.')
  try {
    return Response.json({ ok: true, ...(await recordEvent(session.ctx, input.data)) })
  } catch (error) {
    if (error instanceof UserError) return reply(409, error.message, error.field)
    console.error('Absen gagal', error)
    return reply(500, 'Absen belum tersimpan karena gangguan di server.')
  }
}
