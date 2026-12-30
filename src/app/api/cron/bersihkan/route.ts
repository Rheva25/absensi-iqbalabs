import { timingSafeEqual } from 'node:crypto'
import { getDb } from '@/server/db'
import { deleteExpiredRooms } from '@/server/room'

export async function POST(request: Request) {
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`)
  if (!process.env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response(null, { status: 401 })
  return Response.json({ dihapus: await deleteExpiredRooms(getDb(), Date.now()) })
}
