'use server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { z, ZodError } from 'zod'
import { getDb } from '@/server/db'
import { UserError } from '@/server/errors'
import type { Ctx } from '@/server/planner'
import { allow } from '@/server/rate-limit'
import { resetRoom } from '@/server/room'
import { rooms } from '@/server/schema'
import type { PersonaKey } from '@/server/seed-data'
import { enterAs, readSession } from '@/server/session'
import * as admin from '@/server/services/admin'
import { reviewAttendance } from '@/server/services/attendance'
import { MAX_FILE_BYTES } from '@/server/services/common'
import { markNotificationsRead } from '@/server/services/monitor'
import * as req from '@/server/services/requests'

export type ActionResult = { ok: true; message?: string } | { ok: false; message: string; field?: string; expired?: boolean }

/** Satu pintu untuk semua perubahan data: sesi, pembatasan, dan pesan kesalahan. */
async function run(work: (ctx: Ctx) => Promise<string | void>): Promise<ActionResult> {
  try {
    const session = await readSession()
    if (session.state !== 'ok') return { ok: false, expired: true, message: 'Ruang demo Anda sudah berakhir.' }
    if (!allow(`aksi:${session.ctx.room.id}`, 60, 60_000)) return { ok: false, message: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.' }
    const message = await work(session.ctx)
    revalidatePath('/', 'layout')
    return { ok: true, message: message ?? undefined }
  } catch (error) {
    if (error instanceof UserError) return { ok: false, message: error.message, field: error.field }
    if (error instanceof ZodError) {
      const issue = error.issues[0]
      return { ok: false, message: issue?.message ?? 'Isian tidak valid.', field: issue?.path[0]?.toString() }
    }
    console.error('Aksi gagal', error)
    return { ok: false, message: 'Perubahan belum tersimpan karena gangguan di server. Coba lagi.' }
  }
}

const persona = z.enum(['karyawan', 'atasan', 'hr', 'hr2'])
export async function enterAction(key: PersonaKey): Promise<ActionResult> {
  try {
    await enterAs(persona.parse(key))
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (error) {
    if (error instanceof UserError) return { ok: false, message: error.message }
    console.error('Gagal membuat ruang demo', error)
    return { ok: false, message: 'Ruang demo belum bisa dibuat. Coba lagi sebentar lagi.' }
  }
}
export const resetAction = async () => run(async (ctx) => {
  if (!allow(`reset:${ctx.room.id}`, 5, 10 * 60_000)) throw new UserError('Terlalu sering mengatur ulang. Coba lagi dalam beberapa menit.')
  await resetRoom(ctx.db, ctx.room, ctx.now)
  return 'Data demo kembali ke awal.'
})
export async function leaveAction(): Promise<ActionResult> {
  const session = await readSession()
  if (session.state === 'ok') await getDb().delete(rooms).where(eq(rooms.id, session.ctx.room.id))
  ;(await cookies()).delete('sesi')
  return { ok: true }
}

const id = z.string().min(1).max(36)
const text = z.string().max(300)
const formText = (form: FormData, key: string) => String(form.get(key) ?? '')

export const previewLeaveAction = async (type: string, start: string, end: string) => {
  const session = await readSession()
  if (session.state !== 'ok') return null
  const parsed = req.leaveInput.shape.type.safeParse(type)
  return parsed.success ? req.previewLeave(session.ctx, parsed.data, String(start), String(end)) : null
}
export const submitLeaveAction = async (form: FormData) => run(async (ctx) => {
  const file = form.get('attachment')
  let data: Buffer | null = null
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) throw new UserError('Ukuran berkas maksimal 1 MB.', 'berkas')
    data = Buffer.from(await file.arrayBuffer())
  }
  await req.submitLeave(ctx, req.leaveInput.parse({ type: formText(form, 'type'), start: formText(form, 'start'), end: formText(form, 'end'), reason: formText(form, 'reason') }), data)
  return 'Pengajuan terkirim.'
})
export const submitCorrectionAction = async (input: z.infer<typeof req.correctionInput>) => run(async (ctx) => {
  await req.submitCorrection(ctx, req.correctionInput.parse(input))
  return 'Koreksi terkirim.'
})
export const submitOvertimeAction = async (input: z.infer<typeof req.overtimeInput>) => run(async (ctx) => {
  await req.submitOvertime(ctx, req.overtimeInput.parse(input))
  return 'Pengajuan lembur terkirim.'
})
export const cancelAction = async (requestId: string) => run(async (ctx) => {
  await req.cancelRequest(ctx, id.parse(requestId))
  return 'Pengajuan dibatalkan.'
})
export const decideAction = async (requestId: string, approve: boolean, note: string) => run(async (ctx) => {
  await req.decideRequest(ctx, id.parse(requestId), z.boolean().parse(approve), text.parse(note))
  return approve ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.'
})
export const approveManyAction = async (ids: string[]) => run(async (ctx) => {
  const list = z.array(id).min(1).max(50).parse(ids)
  let done = 0
  const failed: string[] = []
  for (const one of list) {
    try { await req.decideRequest(ctx, one, true, ''); done++ } catch (e) { if (e instanceof UserError) failed.push(e.message); else throw e }
  }
  if (!done) throw new UserError(failed[0] ?? 'Tidak ada yang disetujui.')
  return failed.length ? `${done} disetujui, ${failed.length} gagal: ${failed[0]}` : `${done} pengajuan disetujui.`
})
export const reviewAction = async (employeeId: string, date: string, valid: boolean, note: string) => run(async (ctx) => {
  await reviewAttendance(ctx, id.parse(employeeId), z.string().max(10).parse(date), z.boolean().parse(valid), text.parse(note))
  return valid ? 'Absen dinyatakan sah.' : 'Absen dinyatakan tidak sah.'
})

const adjusted = (n: number) => (n ? ` ${n} cuti disesuaikan.` : '')
export const saveHolidayAction = async (input: z.infer<typeof admin.holidayInput>) => run(async (ctx) => {
  const r = await admin.saveHoliday(ctx, admin.holidayInput.parse(input))
  return `Hari libur tersimpan.${adjusted(r.adjusted)}`
})
export const deleteHolidayAction = async (date: string) => run(async (ctx) => {
  const r = await admin.deleteHoliday(ctx, z.string().max(10).parse(date))
  return `Hari libur dihapus.${adjusted(r.adjusted)}`
})
export const setShiftAction = async (input: z.infer<typeof admin.shiftInput>) => run(async (ctx) => {
  const r = await admin.setShift(ctx, admin.shiftInput.parse(input))
  return `Jadwal tersimpan.${adjusted(r.adjusted)}`
})
export const copyWeekAction = async (week: string, department: string) => run(async (ctx) => {
  const r = await admin.copyPreviousWeek(ctx, String(week), String(department))
  return r.changed ? `${r.changed} jadwal disalin dari minggu lalu.` : 'Jadwal sudah sama dengan minggu lalu.'
})
export const saveEmployeeAction = async (input: z.infer<typeof admin.employeeInput>) => run(async (ctx) => {
  await admin.saveEmployee(ctx, admin.employeeInput.parse(input))
  return 'Data karyawan tersimpan.'
})
export const saveSettingsAction = async (input: z.infer<typeof admin.settingsInput>) => run(async (ctx) => {
  await admin.saveSettings(ctx, admin.settingsInput.parse(input))
  return 'Pengaturan tersimpan.'
})
export const readNotificationsAction = async () => run((ctx) => markNotificationsRead(ctx))
