import { bigint, boolean, char, customType, double, index, int, mysqlTable, primaryKey, text, tinyint, varchar } from 'drizzle-orm/mysql-core'
import type { EventType } from '@/domain/attendance'
import type { RequestKind, RequestStatus, Role } from '@/domain/approval'
import type { HolidayKind } from '@/domain/holidays'
import type { LeaveType } from '@/domain/leave'
import type { ShiftCode } from '@/domain/shifts'

const mediumblob = customType<{ data: Buffer }>({ dataType: () => 'mediumblob' })
const id = (name: string) => varchar(name, { length: 36 })
const day = (name: string) => char(name, { length: 10 })
const ts = (name: string) => bigint(name, { mode: 'number' })
const code = <T extends string>(name: string) => varchar(name, { length: 20 }).$type<T>()

export const rooms = mysqlTable('rooms', {
  id: id('id').primaryKey(),
  createdAt: ts('created_at').notNull(),
  lastActiveAt: ts('last_active_at').notNull(),
  ipHash: char('ip_hash', { length: 64 }).notNull(),
  /** Mulai tanggal ini absensi peran demo diisi pengunjung, bukan simulasi. */
  seededDate: day('seeded_date').notNull(),
  simulatedAt: ts('simulated_at').notNull(),
  officeName: varchar('office_name', { length: 80 }).notNull(),
  officeLat: double('office_lat').notNull(),
  officeLng: double('office_lng').notNull(),
  radiusM: int('radius_m').notNull(),
  toleranceMin: int('tolerance_min').notNull(),
  defaultQuota: int('default_quota').notNull(),
}, (t) => [index('rooms_active').on(t.lastActiveAt), index('rooms_ip').on(t.ipHash, t.createdAt)])

const roomId = () => id('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' })

export const sessions = mysqlTable('sessions', {
  tokenHash: char('token_hash', { length: 64 }).primaryKey(),
  roomId: roomId(),
  employeeId: id('employee_id').notNull(),
  createdAt: ts('created_at').notNull(),
})

export const employees = mysqlTable('employees', {
  roomId: roomId(),
  id: id('id').notNull(),
  name: varchar('name', { length: 80 }).notNull(),
  position: varchar('position', { length: 80 }).notNull(),
  department: varchar('department', { length: 20 }).notNull(),
  role: code<Role>('role').notNull(),
  managerId: id('manager_id'),
  defaultShift: code<ShiftCode>('default_shift').notNull(),
  workdays: varchar('workdays', { length: 20 }).notNull(),
  annualQuota: int('annual_quota').notNull(),
  hiredDate: day('hired_date').notNull(),
  persona: boolean('persona').notNull().default(false),
}, (t) => [primaryKey({ columns: [t.roomId, t.id] })])

export const shiftOverrides = mysqlTable('shift_overrides', {
  roomId: roomId(),
  employeeId: id('employee_id').notNull(),
  date: day('date').notNull(),
  shift: code<ShiftCode | 'off'>('shift').notNull(),
  onHoliday: boolean('on_holiday').notNull().default(false),
}, (t) => [primaryKey({ columns: [t.roomId, t.employeeId, t.date] })])

export const holidays = mysqlTable('holidays', {
  roomId: roomId(),
  date: day('date').notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  kind: code<HolidayKind>('kind').notNull(),
}, (t) => [primaryKey({ columns: [t.roomId, t.date] })])

export type ReviewStatus = 'none' | 'pending' | 'valid' | 'invalid'

export const attendance = mysqlTable('attendance', {
  roomId: roomId(),
  employeeId: id('employee_id').notNull(),
  workDate: day('work_date').notNull(),
  /** Shift dan toleransi saat absen, agar perubahan aturan tidak mengubah riwayat. */
  shift: code<ShiftCode>('shift').notNull(),
  toleranceMin: int('tolerance_min').notNull(),
  checkIn: ts('check_in'),
  breakStart: ts('break_start'),
  breakEnd: ts('break_end'),
  checkOut: ts('check_out'),
  origCheckIn: ts('orig_check_in'),
  origCheckOut: ts('orig_check_out'),
  corrected: boolean('corrected').notNull().default(false),
  outside: boolean('outside').notNull().default(false),
  offline: boolean('offline').notNull().default(false),
  noPhoto: boolean('no_photo').notNull().default(false),
  reason: varchar('reason', { length: 300 }),
  review: code<ReviewStatus>('review').notNull().default('none'),
  reviewNote: varchar('review_note', { length: 300 }),
  reviewedBy: id('reviewed_by'),
  simulated: boolean('simulated').notNull().default(false),
}, (t) => [primaryKey({ columns: [t.roomId, t.employeeId, t.workDate] }), index('attendance_date').on(t.roomId, t.workDate)])

export type LocationMode = 'gps' | 'sim_kantor' | 'sim_luar' | 'none'

export const attendanceEvents = mysqlTable('attendance_events', {
  roomId: roomId(),
  id: id('id').notNull(),
  employeeId: id('employee_id').notNull(),
  workDate: day('work_date').notNull(),
  type: code<EventType>('type').notNull(),
  at: ts('at').notNull(),
  receivedAt: ts('received_at').notNull(),
  offline: boolean('offline').notNull(),
  locationMode: code<LocationMode>('location_mode').notNull(),
  lat: double('lat'),
  lng: double('lng'),
  distanceM: int('distance_m'),
  outside: boolean('outside').notNull(),
  reason: varchar('reason', { length: 300 }),
  photoId: id('photo_id'),
}, (t) => [primaryKey({ columns: [t.roomId, t.id] }), index('events_day').on(t.roomId, t.employeeId, t.workDate)])

export const files = mysqlTable('files', {
  roomId: roomId(),
  id: id('id').notNull(),
  employeeId: id('employee_id').notNull(),
  mime: varchar('mime', { length: 40 }).notNull(),
  data: mediumblob('data').notNull(),
  createdAt: ts('created_at').notNull(),
}, (t) => [primaryKey({ columns: [t.roomId, t.id] })])

export const requests = mysqlTable('requests', {
  roomId: roomId(),
  id: id('id').notNull(),
  kind: code<RequestKind>('kind').notNull(),
  employeeId: id('employee_id').notNull(),
  status: code<RequestStatus>('status').notNull(),
  startDate: day('start_date').notNull(),
  endDate: day('end_date').notNull(),
  leaveType: code<LeaveType>('leave_type'),
  days: int('days').notNull().default(0),
  /** Koreksi: jam masuk/pulang yang benar. Lembur: mulai/selesai. */
  startAt: ts('start_at'),
  endAt: ts('end_at'),
  reason: varchar('reason', { length: 500 }).notNull(),
  attachmentId: id('attachment_id'),
  createdAt: ts('created_at').notNull(),
  managerBy: id('manager_by'),
  managerAt: ts('manager_at'),
  hrBy: id('hr_by'),
  hrAt: ts('hr_at'),
  note: varchar('note', { length: 300 }),
}, (t) => [
  primaryKey({ columns: [t.roomId, t.id] }),
  index('requests_employee').on(t.roomId, t.employeeId, t.startDate),
  index('requests_status').on(t.roomId, t.status),
])

export const leaveDays = mysqlTable('leave_days', {
  roomId: roomId(),
  requestId: id('request_id').notNull(),
  date: day('date').notNull(),
  employeeId: id('employee_id').notNull(),
  charged: boolean('charged').notNull(),
}, (t) => [primaryKey({ columns: [t.roomId, t.requestId, t.date] }), index('leave_days_employee').on(t.roomId, t.employeeId, t.date)])

export const notifications = mysqlTable('notifications', {
  roomId: roomId(),
  id: id('id').notNull(),
  employeeId: id('employee_id').notNull(),
  title: varchar('title', { length: 160 }).notNull(),
  body: varchar('body', { length: 300 }).notNull(),
  href: varchar('href', { length: 160 }).notNull(),
  createdAt: ts('created_at').notNull(),
  isRead: tinyint('is_read').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.roomId, t.id] }), index('notifications_employee').on(t.roomId, t.employeeId, t.createdAt)])

export const auditLogs = mysqlTable('audit_logs', {
  id: bigint('id', { mode: 'number' }).autoincrement().primaryKey(),
  roomId: roomId(),
  at: ts('at').notNull(),
  actorId: id('actor_id').notNull(),
  action: varchar('action', { length: 40 }).notNull(),
  summary: varchar('summary', { length: 300 }).notNull(),
  before: text('before_json'),
  after: text('after_json'),
}, (t) => [index('audit_room').on(t.roomId, t.id)])
