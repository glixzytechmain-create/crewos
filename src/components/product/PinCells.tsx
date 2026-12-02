import { cn } from '@/lib/utils'

export function PinCells({
  value = '',
  length = 6,
  state = 'idle',
  className,
}: {
  value?: string
  length?: number
  state?: 'idle' | 'ok' | 'error'
  className?: string
}) {
  return (
    <div className={cn('flex gap-1.5', className)} role="group" aria-label="ManagerKey PIN">
      {Array.from({ length }).map((_, i) => {
        const ch = value[i]
        const active = i === value.length && value.length < length
        return (
          <div
            key={i}
            className={cn(
              'flex h-11 flex-1 items-center justify-center border font-mono text-lg font-medium transition-colors',
              ch ? 'border-ink bg-white text-ink' : 'border-rule bg-paper-2 text-muted',
              active && 'border-orange bg-white',
              state === 'error' && 'border-red bg-red/5 text-red',
              state === 'ok' && 'border-green bg-green/5 text-green',
            )}
          >
            {ch ?? (active ? <span className="caret-blink text-orange">|</span> : '')}
          </div>
        )
      })}
    </div>
  )
}
