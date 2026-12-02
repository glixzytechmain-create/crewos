import { Navigation } from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusDot } from '@/components/ui/StatusDot'

type MapState = 'inside' | 'outside'

export function GeofenceMap({
  state = 'inside',
  distance = '42 m',
  site = 'Downtown site',
  gateLabel = 'Mercer St Gate',
  className,
}: {
  state?: MapState
  distance?: string
  site?: string
  gateLabel?: string
  className?: string
}) {
  const inside = state === 'inside'
  const dot = inside ? { x: 170, y: 76 } : { x: 58, y: 112 }
  const colour = inside ? 'var(--color-green)' : 'var(--color-red)'

  return (
    <div className={cn('flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-rule bg-paper-2', className)}>
      <div className="relative flex-1 min-h-[140px]">
        <svg viewBox="0 0 320 140" className="h-full w-full block" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="320" height="140" fill="var(--color-paper-2)" />
          {[38, 104, 216, 282].map((x) => (
            <line key={`v${x}`} x1={x} y1="0" x2={x} y2="140" stroke="var(--color-rule-2)" strokeWidth="1" opacity="0.45" />
          ))}
          {[28, 60, 102, 128].map((y) => (
            <line key={`h${y}`} x1="0" y1={y} x2="320" y2={y} stroke="var(--color-rule-2)" strokeWidth="1" opacity="0.45" />
          ))}
          <line x1="0" y1="80" x2="320" y2="80" stroke="var(--color-rule-2)" strokeWidth="3" opacity="0.5" />
          <line x1="196" y1="0" x2="196" y2="140" stroke="var(--color-rule-2)" strokeWidth="3" opacity="0.5" />

          <polygon
            points="120,52 172,34 224,52 224,94 172,112 118,94"
            fill={inside ? 'rgb(46 125 79 / 0.1)' : 'rgb(192 57 43 / 0.06)'}
            stroke={colour}
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />

          <circle cx="172" cy="72" r="3" fill="var(--color-ink)" />
          <text x="178" y="69" fontSize="8" fill="var(--color-ink)" fontFamily="var(--font-mono)">
            {gateLabel}
          </text>

          {!inside && (
            <line x1={dot.x} y1={dot.y} x2="164" y2="74" stroke={colour} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.9" />
          )}

          <circle
            cx={dot.x}
            cy={dot.y}
            r="9"
            fill={colour}
            opacity="0.25"
            className="ring-pulse"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          />
          <circle cx={dot.x} cy={dot.y} r="4.5" fill={colour} stroke="#fff" strokeWidth="1.5" />
        </svg>

        <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-[var(--radius-sharp)] border border-rule bg-white/95 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
          {site}
        </div>
      </div>

      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-t border-rule bg-white px-3 py-2 text-[12px] font-medium',
          inside ? 'text-green' : 'text-red',
        )}
      >
        <span className="flex items-center gap-1.5">
          <StatusDot tone={inside ? 'green' : 'red'} />
          {inside ? `On-site (${distance}) · Ready` : `Too far (${distance} away)`}
        </span>
        {!inside && (
          <span className="flex items-center gap-1 font-mono text-[11px] text-ink-2">
            <Navigation className="size-3 shrink-0" />
            Walk NE to {gateLabel}
          </span>
        )}
      </div>
    </div>
  )
}
