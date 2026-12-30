import type { DepartmentId } from '@/domain/departments'
import type { Role } from '@/domain/approval'
import type { ShiftCode } from '@/domain/shifts'

export type SeedPerson = {
  id: string; name: string; position: string; department: DepartmentId; role: Role; managerId: string | null
  persona?: boolean; roster?: boolean; shift?: ShiftCode; quota?: number; hired: string
}

/** Semua nama fiktif. Kode `k` karyawan, `a` atasan, `h` HR. */
export const PEOPLE: SeedPerson[] = [
  { id: 'a01', name: 'Sari Wulandari', position: 'Manajer Operasional', department: 'operasional', role: 'atasan', managerId: null, persona: true, hired: '2019-03-04' },
  { id: 'k01', name: 'Dimas Pratama', position: 'Staf Operasional', department: 'operasional', role: 'karyawan', managerId: 'a01', persona: true, hired: '2022-02-14' },
  { id: 'k02', name: 'Fitri Handayani', position: 'Koordinator Gudang', department: 'operasional', role: 'karyawan', managerId: 'a01', roster: true, hired: '2020-07-01' },
  { id: 'k03', name: 'Agus Setiawan', position: 'Staf Gudang', department: 'operasional', role: 'karyawan', managerId: 'a01', roster: true, hired: '2021-01-11' },
  { id: 'k04', name: 'Maya Lestari', position: 'Staf Logistik', department: 'operasional', role: 'karyawan', managerId: 'a01', roster: true, hired: '2021-09-20' },
  { id: 'k05', name: 'Rizky Ramadhan', position: 'Staf Logistik', department: 'operasional', role: 'karyawan', managerId: 'a01', roster: true, hired: '2023-04-03' },
  { id: 'k06', name: 'Yohanes Siregar', position: 'Teknisi Lapangan', department: 'operasional', role: 'karyawan', managerId: 'a01', roster: true, hired: '2022-08-15' },
  { id: 'k07', name: 'Nur Aisyah', position: 'Admin Operasional', department: 'operasional', role: 'karyawan', managerId: 'a01', hired: '2024-01-08' },
  { id: 'a02', name: 'Hendra Gunawan', position: 'Manajer Layanan', department: 'layanan', role: 'atasan', managerId: null, hired: '2018-05-21' },
  { id: 'k08', name: 'Putu Ayu Kartika', position: 'Agen Layanan', department: 'layanan', role: 'karyawan', managerId: 'a02', roster: true, hired: '2022-03-28' },
  { id: 'k09', name: 'Bayu Nugroho', position: 'Agen Layanan', department: 'layanan', role: 'karyawan', managerId: 'a02', roster: true, hired: '2023-01-16' },
  { id: 'k10', name: 'Citra Maharani', position: 'Agen Layanan', department: 'layanan', role: 'karyawan', managerId: 'a02', roster: true, hired: '2023-06-05' },
  { id: 'k11', name: 'Eko Prasetyo', position: 'Agen Layanan', department: 'layanan', role: 'karyawan', managerId: 'a02', roster: true, hired: '2024-02-19' },
  { id: 'k12', name: 'Lina Marlina', position: 'Analis Mutu', department: 'layanan', role: 'karyawan', managerId: 'a02', hired: '2021-11-02' },
  { id: 'a03', name: 'Andreas Wijaya', position: 'Manajer Teknologi', department: 'teknologi', role: 'atasan', managerId: null, hired: '2019-10-14' },
  { id: 'k13', name: 'Fajar Hidayat', position: 'Pengembang Backend', department: 'teknologi', role: 'karyawan', managerId: 'a03', hired: '2021-04-12' },
  { id: 'k14', name: 'Intan Permata', position: 'Pengembang Frontend', department: 'teknologi', role: 'karyawan', managerId: 'a03', hired: '2022-06-27' },
  { id: 'k15', name: 'Galih Saputra', position: 'Teknisi Infrastruktur', department: 'teknologi', role: 'karyawan', managerId: 'a03', hired: '2020-12-07' },
  { id: 'k16', name: 'Melati Anggraini', position: 'Desainer Produk', department: 'teknologi', role: 'karyawan', managerId: 'a03', hired: '2023-08-21' },
  { id: 'h01', name: 'Ratna Kusuma', position: 'Manajer HR', department: 'sdm', role: 'hr', managerId: null, persona: true, hired: '2018-02-05' },
  { id: 'h02', name: 'Bagus Hartono', position: 'Staf HR', department: 'sdm', role: 'hr', managerId: null, persona: true, hired: '2021-07-19' },
  { id: 'a04', name: 'Dewi Safitri', position: 'Manajer Keuangan', department: 'sdm', role: 'atasan', managerId: null, hired: '2019-01-07' },
  { id: 'k17', name: 'Tono Sudarsono', position: 'Staf Keuangan', department: 'sdm', role: 'karyawan', managerId: 'a04', hired: '2020-03-09' },
  { id: 'k18', name: 'Wahyu Kurniawan', position: 'Staf Pajak', department: 'sdm', role: 'karyawan', managerId: 'a04', hired: '2022-10-10' },
]

export const PERSONAS = { karyawan: 'k01', atasan: 'a01', hr: 'h01', hr2: 'h02' } as const
export type PersonaKey = keyof typeof PERSONAS

export const COMPANY = 'PT Contoh Nusantara'
export const OFFICE = { officeName: 'Kantor Pusat', officeLat: -6.2, officeLng: 106.816, radiusM: 150, toleranceMin: 10, defaultQuota: 12 }
