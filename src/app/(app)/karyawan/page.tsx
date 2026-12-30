import type { Metadata } from 'next'
import { yearOf, wibDate } from '@/domain/time'
import { EmployeeManager } from '@/features/kelola/employee-manager'
import { listEmployees, parseWorkdays } from '@/server/planner'
import { leaveBalance } from '@/server/services/requests'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Karyawan' }

export default async function Karyawan() {
  const ctx = await requirePage('hr')
  const people = await listEmployees(ctx.db, ctx.room.id)
  const year = yearOf(wibDate(ctx.now))
  const left = await Promise.all(people.map((p) => leaveBalance(ctx.db, p, year)))
  return <EmployeeManager year={year} defaultQuota={ctx.room.defaultQuota} managers={people.filter((p) => p.role === 'atasan').map((p) => ({ id: p.id, name: p.name }))}
    people={people.map((p, i) => ({ id: p.id, name: p.name, position: p.position, department: p.department, role: p.role, managerId: p.managerId, defaultShift: p.defaultShift, workdays: parseWorkdays(p.workdays), annualQuota: p.annualQuota, remaining: left[i]!.remaining }))} />
}
