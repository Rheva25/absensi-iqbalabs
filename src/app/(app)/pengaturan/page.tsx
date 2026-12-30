import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui'
import { SettingsForm } from '@/features/kelola/settings-form'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Pengaturan' }

export default async function Pengaturan() {
  const { room } = await requirePage('hr')
  const { officeName, officeLat, officeLng, radiusM, toleranceMin, defaultQuota } = room
  return <div className="max-w-xl"><PageHeader title="Pengaturan" note="Berlaku untuk absen berikutnya. Riwayat memakai aturan saat absen dilakukan." /><SettingsForm initial={{ officeName, officeLat, officeLng, radiusM, toleranceMin, defaultQuota }} /></div>
}
