export type Role = 'karyawan' | 'atasan' | 'hr'
export const ROLE_LABEL: Record<Role, string> = { karyawan: 'Karyawan', atasan: 'Atasan', hr: 'HR' }
export type RequestKind = 'cuti' | 'koreksi' | 'lembur'
export const KIND_LABEL: Record<RequestKind, string> = { cuti: 'Cuti & izin', koreksi: 'Koreksi absen', lembur: 'Lembur' }
export type RequestStatus = 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'cancelled'
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  pending_manager: 'Menunggu atasan', pending_hr: 'Menunggu HR', approved: 'Disetujui', rejected: 'Ditolak', cancelled: 'Dibatalkan',
}
export type Person = { id: string; role: Role; managerId: string | null }

export const isPending = (s: RequestStatus): boolean => s === 'pending_manager' || s === 'pending_hr'

/** Pengajuan atasan dan HR tidak punya atasan di aplikasi, jadi langsung ke HR. */
export const initialStage = (requester: Person): RequestStatus =>
  requester.role === 'karyawan' && requester.managerId ? 'pending_manager' : 'pending_hr'

export function canDecide(actor: Person, requester: Person, status: RequestStatus): boolean {
  if (actor.id === requester.id) return false
  if (status === 'pending_manager') return actor.role === 'atasan' && requester.managerId === actor.id
  return status === 'pending_hr' && actor.role === 'hr'
}

export function nextStatus(kind: RequestKind, status: RequestStatus, approve: boolean): RequestStatus {
  if (!isPending(status)) throw new Error('Pengajuan sudah diputuskan')
  if (!approve) return 'rejected'
  return status === 'pending_manager' && kind === 'cuti' ? 'pending_hr' : 'approved'
}
