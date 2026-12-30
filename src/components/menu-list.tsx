'use client'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { Role } from '@/domain/approval'
import { NAV } from './nav'

export function MenuList({ role }: { role: Role }) {
  const shown = new Set<string>(NAV[role].bottom.map((i) => i.href))
  return (
    <div className="space-y-6">
      {NAV[role].groups.map((g) => ({ ...g, items: g.items.filter((i) => !shown.has(i.href)) })).filter((g) => g.items.length).map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-sm font-semibold text-muted">{g.title}</h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {g.items.map(({ href, label, Icon }) => <li key={href}><Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium"><Icon aria-hidden className="size-5 text-accent" />{label}<ChevronRight aria-hidden className="ml-auto size-4 text-muted" /></Link></li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
