import { cn } from '@/lib/utils'

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" fill="var(--color-ink)" />
      <rect x="7" y="7" width="7" height="7" fill="var(--color-paper)" />
      <rect x="18" y="7" width="7" height="7" fill="var(--color-paper)" />
      <rect x="7" y="18" width="7" height="7" fill="var(--color-paper)" />
      <rect x="18" y="18" width="7" height="7" fill="var(--color-orange)" />
    </svg>
  )
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Mark className="size-7 shrink-0" />
      {!compact && (
        <span className="font-display text-[17px] font-extrabold uppercase leading-none tracking-[-0.03em]">
          Crew<span className="text-orange">OS</span>
        </span>
      )}
    </span>
  )
}
