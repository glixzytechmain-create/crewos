import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function PageHeader({
  eyebrow,
  title,
  meta,
  actions,
  className,
}: {
  eyebrow: string
  title: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="size-1.5 bg-orange" />
          <span className="mono-label !text-ink">{eyebrow}</span>
        </div>
        <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] md:text-[28px]">{title}</h1>
        {meta && <div className="mt-1 font-mono text-[11px] text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Stat({
  label,
  value,
  sub,
  tone = 'ink',
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'ink' | 'orange' | 'green' | 'red' | 'amber'
  className?: string
}) {
  const toneClass = {
    ink: 'text-ink',
    orange: 'text-orange',
    green: 'text-green',
    red: 'text-red',
    amber: 'text-amber',
  }[tone]

  return (
    <div className={cn('border border-rule bg-white p-4', className)}>
      <div className="mono-label !text-[9px]">{label}</div>
      <div className={cn('mt-2 font-display text-[30px] font-extrabold leading-none tracking-[-0.03em]', toneClass)}>
        {value}
      </div>
      {sub && <div className="mt-2 font-mono text-[10px] text-muted">{sub}</div>}
    </div>
  )
}

export function SectionCard({
  title,
  eyebrow,
  action,
  actions,
  children,
  className,
  bodyClassName = 'p-4',
}: {
  title: ReactNode
  eyebrow?: string
  action?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn('border border-rule bg-white', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-rule px-4 py-2.5">
        <div className="flex items-center gap-2">
          {eyebrow && <span className="mono-label text-muted">{eyebrow} ·</span>}
          <span className="mono-label shrink-0 !text-ink">{title}</span>
        </div>
        {actions ?? action}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}
