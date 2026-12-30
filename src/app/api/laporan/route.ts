import { departmentName } from '@/domain/departments'
import { toCsv } from '@/domain/csv'
import { monthRecap, pickMonth } from '@/server/services/monitor'
import { readSession } from '@/server/session'

export async function GET(request: Request) {
  const session = await readSession()
  if (session.state !== 'ok' || session.ctx.me.role === 'karyawan') return new Response('Tidak diizinkan.', { status: 403 })
  const query = new URL(request.url).searchParams
  const month = pickMonth(query.get('bulan') ?? undefined, session.ctx.now)
  const rows = await monthRecap(session.ctx, month, query.get('departemen'))
  const hours = (min: number) => (min / 60).toFixed(1).replace('.', ',')
  const csv = toCsv([
    ['Nama', 'Jabatan', 'Departemen', 'Hari kerja', 'Hadir', 'Terlambat', 'Menit terlambat', 'Pulang cepat', 'Tidak lengkap', 'Cuti', 'Sakit', 'Izin', 'Alpa', 'Jam kerja', 'Jam lembur'],
    ...rows.map((r) => [r.person.name, r.person.position, departmentName(r.person.department), r.workdays, r.present, r.late, r.lateMin, r.early, r.incomplete, r.leave, r.sick, r.permit, r.absent, hours(r.workedMin), hours(r.overtimeMin)]),
  ])
  return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="rekap-absensi-${month}.csv"`, 'Cache-Control': 'no-store' } })
}
