import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

export function StepNav({ prev, next, label, prevLabel, nextLabel }: { prev: string | null; next: string | null; label: string; prevLabel: string; nextLabel: string }) {
  const box = 'inline-flex size-11 items-center justify-center rounded-lg border border-line bg-surface'
  return (
    <nav aria-label="Pindah periode" className="flex items-center gap-2">
      {prev ? <Link href={prev} aria-label={prevLabel} className={`${box} hover:bg-sunken`}><ChevronLeft aria-hidden className="size-5" /></Link> : <span aria-hidden className={`${box} opacity-40`}><ChevronLeft className="size-5" /></span>}
      <span className="min-w-32 text-center font-semibold">{label}</span>
      {next ? <Link href={next} aria-label={nextLabel} className={`${box} hover:bg-sunken`}><ChevronRight aria-hidden className="size-5" /></Link> : <span aria-hidden className={`${box} opacity-40`}><ChevronRight className="size-5" /></span>}
    </nav>
  )
}
