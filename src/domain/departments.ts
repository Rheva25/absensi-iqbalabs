export const DEPARTMENTS = {
  operasional: 'Operasional',
  layanan: 'Layanan Pelanggan',
  teknologi: 'Teknologi',
  sdm: 'SDM & Keuangan',
} as const
export type DepartmentId = keyof typeof DEPARTMENTS
export const departmentName = (id: string): string => DEPARTMENTS[id as DepartmentId] ?? id
