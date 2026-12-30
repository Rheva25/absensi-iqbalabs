import 'server-only'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { Role } from '@/domain/approval'
import { MINUTE } from '@/domain/time'
import { getDb } from './db'
import { getEmployee, type Ctx } from './planner'
import { createRoom, isExpired } from './room'
import { rooms, sessions } from './schema'
import { PERSONAS, type PersonaKey } from './seed-data'
import { syncSimulation } from './simulate'

const COOKIE = 'sesi'
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

function secret(): string {
  const value = process.env.SESSION_SECRET
  if (!value || value.length < 32) throw new Error('SESSION_SECRET minimal 32 karakter')
  return value
}

/** Alamat IP tidak pernah disimpan, hanya sidik jarinya untuk pembatasan. */
export async function clientIpHash(): Promise<string> {
  const h = await headers()
  // x-real-ip ditulis proksi hosting. Entri awal x-forwarded-for bisa dipalsukan pengunjung, jadi hanya yang terakhir dipakai.
  const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'lokal'
  return createHmac('sha256', secret()).update(ip).digest('hex')
}

export type SessionState = { state: 'none' } | { state: 'expired' } | { state: 'ok'; ctx: Ctx }

export const readSession = cache(async (): Promise<SessionState> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return { state: 'none' }
  const db = getDb()
  const now = Date.now()
  const [row] = await db.select().from(sessions).innerJoin(rooms, eq(rooms.id, sessions.roomId)).where(eq(sessions.tokenHash, hashToken(token)))
  if (!row || isExpired(row.rooms, now)) return { state: 'expired' }
  const me = await getEmployee(db, row.rooms.id, row.sessions.employeeId)
  if (!me) return { state: 'expired' }
  if (now - row.rooms.lastActiveAt > 5 * MINUTE) await db.update(rooms).set({ lastActiveAt: now }).where(eq(rooms.id, row.rooms.id))
  await syncSimulation(db, row.rooms, now)
  return { state: 'ok', ctx: { db, room: row.rooms, me, now } }
})

/** Dipakai halaman: mengalihkan bila sesi habis atau peran tidak sesuai. */
export async function requirePage(...roles: Role[]): Promise<Ctx> {
  const session = await readSession()
  if (session.state !== 'ok') redirect(session.state === 'expired' ? '/?berakhir=1' : '/')
  if (roles.length && !roles.includes(session.ctx.me.role)) redirect('/beranda')
  return session.ctx
}

export async function enterAs(persona: PersonaKey): Promise<void> {
  const db = getDb()
  const jar = await cookies()
  const employeeId = PERSONAS[persona]
  const session = await readSession()
  const old = jar.get(COOKIE)?.value
  if (session.state === 'ok' && old) {
    await db.update(sessions).set({ employeeId }).where(and(eq(sessions.tokenHash, hashToken(old)), eq(sessions.roomId, session.ctx.room.id)))
    return
  }
  const now = Date.now()
  const room = await createRoom(db, await clientIpHash(), now)
  const token = randomBytes(32).toString('base64url')
  await db.insert(sessions).values({ tokenHash: hashToken(token), roomId: room.id, employeeId, createdAt: now })
  jar.set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 3600, secure: (process.env.APP_ORIGIN ?? '').startsWith('https://'),
  })
}
