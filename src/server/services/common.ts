import { randomUUID } from 'node:crypto'
import { and, count, eq } from 'drizzle-orm'
import type { Conn, Tx } from '../db'
import { ForbiddenError, UserError } from '../errors'
import { getEmployee, type Ctx, type Employee } from '../planner'
import { auditLogs, employees, files, notifications } from '../schema'

export const MAX_FILE_BYTES = 1024 * 1024
const MAX_FILES_PER_ROOM = 60

export function requireHr(ctx: Ctx): void {
  if (ctx.me.role !== 'hr') throw new ForbiddenError()
}

/** Mengunci baris karyawan agar dua perubahan bersamaan diproses bergantian. */
export async function lockEmployee(tx: Tx, roomId: string, id: string): Promise<Employee> {
  const [row] = await tx.select().from(employees).where(and(eq(employees.roomId, roomId), eq(employees.id, id))).for('update')
  if (!row) throw new UserError('Karyawan tidak ditemukan.')
  return row
}

export async function audit(tx: Conn, ctx: Ctx, action: string, summary: string, before?: unknown, after?: unknown): Promise<void> {
  await tx.insert(auditLogs).values({
    roomId: ctx.room.id, at: ctx.now, actorId: ctx.me.id, action, summary: summary.slice(0, 300),
    before: before === undefined ? null : JSON.stringify(before), after: after === undefined ? null : JSON.stringify(after),
  })
}

export async function notify(tx: Conn, ctx: Ctx, to: string[], title: string, body: string, href: string): Promise<void> {
  const targets = [...new Set(to)].filter((id) => id !== ctx.me.id)
  if (!targets.length) return
  await tx.insert(notifications).values(targets.map((employeeId) => ({
    roomId: ctx.room.id, id: randomUUID(), employeeId, title: title.slice(0, 160), body: body.slice(0, 300), href, createdAt: ctx.now,
  })))
}

export async function hrIds(tx: Conn, roomId: string): Promise<string[]> {
  const rows = await tx.select({ id: employees.id }).from(employees).where(and(eq(employees.roomId, roomId), eq(employees.role, 'hr')))
  return rows.map((r) => r.id)
}

/** Jenis berkas ditentukan dari isinya, bukan dari nama atau klaim peramban. */
export function sniffMime(data: Buffer): 'image/jpeg' | 'image/png' | 'application/pdf' | null {
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf'
  return null
}

export async function saveFile(tx: Conn, ctx: Ctx, data: Buffer, allowPdf: boolean): Promise<string> {
  if (data.length > MAX_FILE_BYTES) throw new UserError('Ukuran berkas maksimal 1 MB.', 'berkas')
  const mime = sniffMime(data)
  if (!mime || (mime === 'application/pdf' && !allowPdf)) throw new UserError(allowPdf ? 'Berkas harus JPG, PNG, atau PDF.' : 'Foto harus JPG atau PNG.', 'berkas')
  const [total] = await tx.select({ n: count() }).from(files).where(eq(files.roomId, ctx.room.id))
  if (total!.n >= MAX_FILES_PER_ROOM) throw new UserError('Batas berkas ruang demo tercapai. Atur ulang data demo untuk mengosongkannya.', 'berkas')
  const id = randomUUID()
  await tx.insert(files).values({ roomId: ctx.room.id, id, employeeId: ctx.me.id, mime, data, createdAt: ctx.now })
  return id
}

export async function readFile(ctx: Ctx, id: string) {
  const [file] = await ctx.db.select().from(files).where(and(eq(files.roomId, ctx.room.id), eq(files.id, id)))
  if (!file) return null
  if (file.employeeId === ctx.me.id || ctx.me.role === 'hr') return file
  const owner = await getEmployee(ctx.db, ctx.room.id, file.employeeId)
  return ctx.me.role === 'atasan' && owner?.managerId === ctx.me.id ? file : null
}

/** Karyawan yang datanya boleh dilihat: diri sendiri, tim langsung, atau semua untuk HR. */
export const canSee = (me: Employee, person: Employee): boolean =>
  me.role === 'hr' || person.id === me.id || (me.role === 'atasan' && person.managerId === me.id)
