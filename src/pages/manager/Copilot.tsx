import { useState } from 'react'
import { ArrowUpRight, Loader2, Lock, Send, Sparkles } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { StatusDot, Tag } from '@/components/ui/StatusDot'
import { CopilotBrief } from '@/components/product/CopilotBrief'

const SUGGESTIONS = [
  'Who is late today?',
  'What is our coverage?',
  'Any check-in anomalies?',
  'Any pending approvals?',
  'Who is on the Harbour site?',
]

type Line = { text: string; source: string; refs: string }

const ANSWERS: Record<string, Line[]> = {
  'Who is late today?': [
    {
      text: 'Priya Shah (Prep cook, Downtown) is late and checked in at 08:19 (19 min after 08:00 shift start).',
      source: 'Attendance',
      refs: 'ATT-1073',
    },
    {
      text: 'Mia Novak (Host, Riverside) is late and checked in at 08:21 (21 min late after 2 failed PINs).',
      source: 'Attendance',
      refs: 'ATT-1135',
    },
  ],
  'What is our coverage?': [
    {
      text: 'Weighted coverage is 93% across 2 sites. Front of house is short one for the 08:00.',
      source: 'Roster',
      refs: 'SHIFT-0800-FOH',
    },
    {
      text: 'Riverside is fully covered for the morning shift. Evening shift (12:00) has 2 scheduled.',
      source: 'Roster',
      refs: 'SHIFT-1200-REV',
    },
  ],
  'Any check-in anomalies?': [
    {
      text: 'Marco Torres (Downtown) has not checked in 24 min after shift start. ManagerKey issued at 07:57 is still unused.',
      source: 'Anomaly Detection',
      refs: 'ATT-1101 · KEY-4412',
    },
    {
      text: 'Mia Novak had two failed PIN attempts from 1.4 km outside the geofence before succeeding inside.',
      source: 'Anomaly Detection',
      refs: 'ATT-1135 · KEY-4419',
    },
  ],
  'Any pending approvals?': [
    {
      text: '3 requests waiting: Sofia Marino (leave, 2 days), Noah Bennett (swap, 6h), Priya Shah (half day, 3h).',
      source: 'Leave',
      refs: 'LV-241 · LV-238 · LV-236',
    },
  ],
  'Who is on the Harbour site?': [
    {
      text: 'I found no records for Harbour. It is a draft site with zero rostered crew and no attendance events. Nothing to report.',
      source: 'Org',
      refs: 'SITE-HARBOUR',
    },
  ],
  default: [
    {
      text: 'I can only answer from records you are authorized to see. Try one of the suggested questions about attendance, coverage, anomalies or approvals.',
      source: 'Policy',
      refs: 'RBAC-SCOPED',
    },
  ],
}

export default function Copilot() {
  const [input, setInput] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function ask(q: string) {
    const trimmed = q.trim()
    if (!trimmed) return
    setInput(trimmed)
    setLoading(true)
    setAsked(null)
    setTimeout(() => {
      setAsked(trimmed)
      setLoading(false)
    }, 700)
  }

  const lines = asked ? ANSWERS[asked] ?? ANSWERS.default : null

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Crew Copilot"
        title="Shift brief"
        meta="Grounded in authorized records only · chat is never used as input"
        actions={
          <Tag tone="green">
            <StatusDot tone="green" pulse /> Live
          </Tag>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="border border-rule bg-ink p-5 text-paper">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-orange" />
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-paper/50">Ask Copilot</span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                ask(input)
              }}
              className="mt-3 flex gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about today's shift, anomalies or leave…"
                className="h-11 flex-1 border border-paper/20 bg-transparent px-3 text-sm text-paper placeholder:text-paper/40 outline-none focus:border-orange"
              />
              <button
                type="submit"
                aria-label="Ask Copilot"
                className="flex size-11 items-center justify-center bg-orange text-white transition-colors hover:bg-orange-2 active:translate-y-px"
              >
                <Send className="size-4" />
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="border border-paper/20 px-2.5 py-1 font-mono text-[10px] text-paper/70 transition-colors hover:border-paper/50 hover:text-paper"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-2 border border-rule bg-paper p-6">
              <Loader2 className="size-4 animate-spin text-orange" />
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                Reading authorized records…
              </span>
            </div>
          )}

          {asked && lines && !loading && (
            <SectionCard title={`Answer · ${asked}`} bodyClassName="divide-y divide-rule">
              {lines.map((l, i) => (
                <div key={i} className="px-4 py-3">
                  <p className="text-[13px] leading-relaxed text-ink-2">{l.text}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="inline-flex border border-rule-2 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                      {l.source}
                    </span>
                    <span className="font-mono text-[9px] tracking-[0.04em] text-muted">{l.refs}</span>
                  </div>
                </div>
              ))}
            </SectionCard>
          )}

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
            <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-orange" />
            Crew Copilot only reads attendance, roster and leave records for your sites. Crew chat is never fed
            into the model, eliminating prompt-injection risks.
          </p>

          <SectionCard title="Grounded sources" bodyClassName="divide-y divide-rule">
            {[
              { name: 'Attendance', detail: 'Signed check-in events & ManagerKeys', value: '14 today' },
              { name: 'Roster', detail: 'Shifts and coverage percentages', value: '4 shifts' },
              { name: 'Leave', detail: 'Requests and balances', value: '3 open' },
            ].map((s) => (
              <div key={s.name} className="flex items-center gap-3 px-4 py-3">
                <StatusDot tone="green" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] text-ink">{s.name}</div>
                  <div className="font-mono text-[10px] text-muted">{s.detail}</div>
                </div>
                <span className="font-mono text-[10px] text-muted">{s.value}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
              <Lock className="size-3" /> Read-only · scoped to your sites
            </div>
          </SectionCard>
        </div>

        <CopilotBrief />
      </div>
    </div>
  )
}
