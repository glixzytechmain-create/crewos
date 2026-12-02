import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Tone = 'green' | 'amber' | 'red' | 'orange' | 'muted' | 'blue'

const TONE: Record<Tone, string> = {
  green: 'bg-green',
  amber: 'bg-amber',
  red: 'bg-red',
  orange: 'bg-orange',
  muted: 'bg-muted',
  blue: 'bg-blue',
}

export function StatusDot({ tone = 'muted', pulse = false, className }: { tone?: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn('relative inline-flex size-2 shrink-0', className)}>
      {pulse && <span className={cn('absolute inset-0 rounded-full opacity-40 ring-pulse', TONE[tone])} />}
      <span className={cn('relative size-2 rounded-full', TONE[tone])} />
    </span>
  )
}

export function Tag({ children, tone = 'muted', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  const toneText: Record<Tone, string> = {
    green: 'text-green border-green/30 bg-green/5',
    amber: 'text-amber border-amber/30 bg-amber/5',
    red: 'text-red border-red/30 bg-red/5',
    orange: 'text-orange-2 border-orange/30 bg-orange/5',
    muted: 'text-muted border-rule-2 bg-transparent',
    blue: 'text-blue border-blue/30 bg-blue/5',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]',
        toneText[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
