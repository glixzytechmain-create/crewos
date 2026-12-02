import { cn } from '@/lib/utils'
import { StatusDot } from '@/components/ui/StatusDot'

export function ManagerKeyCard({ className }: { className?: string }) {
  return (
    <div className={cn('docket overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
        <span className="mono-label !text-ink">ManagerKey · live</span>
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-orange-2">
          <StatusDot tone="orange" pulse /> Unused
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-end justify-between">
          <div>
            <div className="mono-label">One-time code</div>
            <div className="mt-2 font-mono text-[34px] font-medium leading-none tracking-[0.16em] text-ink">
              4829 06
            </div>
          </div>
          <div className="text-right">
            <div className="mono-label">Expires in</div>
            <div className="mt-1 font-mono text-lg font-medium text-orange-2">00:54</div>
          </div>
        </div>

        <div className="mt-4 h-1 w-full bg-paper-3">
          <div className="h-1 w-[88%] bg-orange" />
        </div>

        <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-muted">
          <span>Issued to Amara O. · EMP-1042</span>
          <span>07:57:06</span>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-rule border-t border-rule bg-paper-2">
        {[
          ['Scope', '1 shift'],
          ['Uses', '1 of 1'],
          ['Site', 'Downtown'],
        ].map(([k, v]) => (
          <div key={k} className="px-4 py-3">
            <div className="mono-label !text-[9px]">{k}</div>
            <div className="mt-1 font-mono text-xs text-ink">{v}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-rule px-4 py-3">
        <span className="text-xs text-muted">Signed by J. Ruiz, supervisor</span>
        <button
          type="button"
          className="border border-rule-2 bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2 transition-colors hover:border-ink hover:text-ink active:translate-y-px"
        >
          Revoke
        </button>
      </div>
    </div>
  )
}
