'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

/** Pilihan yang langsung mengubah alamat halaman, jadi bisa dibagikan dan tombol kembali bekerja. */
export function FilterSelect({ name, label, value, options }: { name: string; label: string; value: string; options: { value: string; label: string }[] }) {
  const router = useRouter(), path = usePathname(), params = useSearchParams()
  const [pending, start] = useTransition()
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select className="control w-auto min-w-44 text-sm font-medium" value={value} aria-busy={pending} onChange={(e) => {
        const next = new URLSearchParams(params)
        if (e.target.value) next.set(name, e.target.value); else next.delete(name)
        start(() => router.replace(`${path}?${next}`, { scroll: false }))
      }}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </label>
  )
}
