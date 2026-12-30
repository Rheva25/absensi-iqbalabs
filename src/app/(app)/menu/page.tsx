import type { Metadata } from 'next'
import { MenuList } from '@/components/menu-list'
import { requirePage } from '@/server/session'

export const metadata: Metadata = { title: 'Menu lain' }
export default async function Menu() {
  const { me } = await requirePage()
  return <><h1 className="mb-5 text-2xl font-bold">Menu lain</h1><MenuList role={me.role} /></>
}
