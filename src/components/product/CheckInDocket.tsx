import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusDot } from '@/components/ui/StatusDot'
import { GeofenceMap } from './GeofenceMap'
import { PinCells } from './PinCells'

export function CheckInDocket({ className }: { className?: string }) {
  return (
    <div className={cn('docket w-full max-w-[452px] overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
        <span className="mono-label !text-ink">CrewOS · Employee</span>
        <span className="font-mono text-[10px] tracking-[0.12em] text-muted">MON 02 DEC · 07:58</span>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mono-label">Check-in</div>
            <div className="mt-1 font-display text-xl font-bold leading-tight">Downtown site</div>
            <div className="font-mono text-[11px] text-muted">08:00 — 16:00 · Line cook</div>
          </div>
          <div className="flex items-center gap-1.5 border border-green/40 bg-green/5 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-green">
            <StatusDot tone="green" pulse /> On site
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-y border-rule py-2">
          <span className="font-display text-sm font-semibold">Amara Okafor</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">EMP-1042</span>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="mono-label">ManagerKey</span>
            <span className="font-mono text-[10px] text-muted">expires 0:54</span>
          </div>
          <PinCells value="4829" className="mt-2" />
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted">
            <span>Issued by J. Ruiz · 07:57</span>
            <span className="text-orange-2">single use</span>
          </div>
        </div>

        <div className="mt-4">
          <GeofenceMap className="h-[104px]" />
        </div>
      </div>

      <div className="border-t border-rule bg-paper-2 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
            <span className="size-1.5 rounded-full bg-green" /> Location read once
          </span>
          <span className="inline-flex items-center gap-2 bg-ink px-3 py-2 text-xs font-medium text-paper">
            Confirm check-in <ArrowRight className="size-3.5" />
          </span>
        </div>
      </div>
    </div>
  )
}
