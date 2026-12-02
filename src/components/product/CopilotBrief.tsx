import { ArrowUpRight, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusDot } from '@/components/ui/StatusDot'
import { COVERAGE, DEMO } from '@/lib/data'

const LINES = [
  {
    n: '01',
    text: '1 of 14 has not checked in (Marco T.); 2 are late (Priya S., Mia N.).',
    source: 'ATTENDANCE',
    refs: 'ATT-1101 · ATT-1073 · ATT-1135',
    tone: 'amber' as const,
  },
  {
    n: '02',
    text: '3 leave requests are waiting. The oldest has been open for 2 days.',
    source: 'LEAVE',
    refs: 'LV-241 · LV-238 · LV-236',
    tone: 'muted' as const,
  },
  {
    n: '03',
    text: `Weighted coverage is ${COVERAGE}%. Front of house is short one for the 08:00.`,
    source: 'ROSTER',
    refs: 'SHIFT-0800-FOH',
    tone: 'green' as const,
  },
]

export function CopilotBrief({ className }: { className?: string }) {
  return (
    <div className={cn('docket overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-2.5">
        <span className="flex items-center gap-2 mono-label !text-ink">
          <Sparkles className="size-3.5 text-orange" /> Shift brief
        </span>
        <span className="font-mono text-[10px] tracking-[0.12em] text-muted">
          {DEMO.day.toUpperCase()} · {DEMO.now}
        </span>
      </div>

      <div className="divide-y divide-rule">
        {LINES.map((line) => (
          <div key={line.n} className="flex gap-3 px-4 py-3.5">
            <span className="mt-0.5 font-mono text-[10px] text-muted">{line.n}</span>
            <div className="flex-1">
              <p className="text-[13px] leading-relaxed text-ink-2">{line.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em]',
                    line.tone === 'amber' && 'border-amber/30 text-amber',
                    line.tone === 'green' && 'border-green/30 text-green',
                    line.tone === 'muted' && 'border-rule-2 text-muted',
                  )}
                >
                  <span
                    className={cn(
                      'size-1 rounded-full',
                      line.tone === 'amber' && 'bg-amber',
                      line.tone === 'green' && 'bg-green',
                      line.tone === 'muted' && 'bg-muted',
                    )}
                  />
                  {line.source}
                </span>
                <span className="font-mono text-[9px] tracking-[0.04em] text-muted">{line.refs}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-rule bg-paper-2 px-4 py-3">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
          <StatusDot tone="green" /> 11 records read
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">
          Sources <ArrowUpRight className="size-3" />
        </span>
      </div>
    </div>
  )
}
