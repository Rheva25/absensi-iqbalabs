import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')

const VARIANTS = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover',
  secondary: 'border border-control bg-surface text-ink hover:bg-sunken',
  danger: 'border border-bad bg-surface text-bad hover:bg-bad-soft',
  quiet: 'text-accent hover:bg-accent-soft',
}
export const buttonClass = (variant: keyof typeof VARIANTS = 'primary', extra?: string) =>
  cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 disabled:opacity-55', VARIANTS[variant], extra)

export function Button({ variant, className, ...props }: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS }) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />
}
export function LinkButton({ variant, className, ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof VARIANTS }) {
  return <Link {...props} className={buttonClass(variant, className as string)} />
}

export function PageHeader({ title, children, note }: { title: string; children?: ReactNode; note?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-2xl font-bold lg:text-[1.75rem]">{title}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function Panel({ title, action, children, className, id }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx('rounded-xl border border-line bg-surface', className)}>
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-5">
          <h2 className="text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-1.5 text-sm font-medium text-bad">{error}</p>}
    </div>
  )
}

export const initials = (name: string): string => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')
export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden className={cx('inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent', className)}>{initials(name)}</span>
}

const TONES = {
  good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad',
  leave: 'bg-leave-soft text-leave', accent: 'bg-accent-soft text-accent', plain: 'bg-sunken text-muted',
}
export type Tone = keyof typeof TONES
export function Badge({ tone = 'plain', icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold [&_svg]:size-3.5', TONES[tone])}>{icon}{children}</span>
}
export function Notice({ tone = 'accent', icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return <div className={cx('flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0', TONES[tone])}>{icon}<div className="min-w-0">{children}</div></div>
}
