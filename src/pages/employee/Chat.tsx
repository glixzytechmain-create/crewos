import { useState } from 'react'
import type { FormEvent } from 'react'
import { Send } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusDot } from '@/components/ui/StatusDot'
import { MESSAGES, type Message } from '@/lib/data'
import { cn } from '@/lib/utils'

const CHANNELS = [
  { name: 'Crew', unread: 3, active: true },
  { name: 'Downtown', unread: 0 },
  { name: 'Riverside', unread: 1 },
  { name: 'Announcements', unread: 0 },
]

export default function CrewChat() {
  const [messages, setMessages] = useState<Message[]>(MESSAGES)
  const [input, setInput] = useState('')

  function send(e: FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    setMessages((m) => [
      ...m,
      { from: 'Amara Okafor', initials: 'AO', time: 'now', text, mine: true },
    ])
    setInput('')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Chat"
        title="Crew chat"
        meta="Downtown · 6 members"
        actions={
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-green">
            <StatusDot tone="green" pulse /> Live
          </span>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="hidden border border-rule bg-white lg:block">
          <div className="border-b border-rule px-3 py-2.5">
            <span className="mono-label !text-ink">Channels</span>
          </div>
          <nav className="p-2">
            {CHANNELS.map((c) => (
              <button
                key={c.name}
                type="button"
                className={cn(
                  'flex w-full items-center justify-between border-l-2 px-3 py-2 text-left text-[13px] transition-colors',
                  c.active
                    ? 'border-orange bg-paper-2 text-ink'
                    : 'border-transparent text-muted hover:bg-paper hover:text-ink',
                )}
              >
                <span>{c.name}</span>
                {c.unread > 0 && (
                  <span className="flex size-4 items-center justify-center bg-orange font-mono text-[9px] text-white">
                    {c.unread}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="border-t border-rule p-3">
            <div className="mono-label !text-[9px]">Pinned</div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              ManagerKey goes out 3 minutes before each shift. Be at the door.
            </p>
          </div>
        </aside>

        <div className="docket flex min-h-[520px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
            <div>
              <div className="font-display text-sm font-bold"># Downtown</div>
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                6 members · 3 online
              </div>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Mon 02 Dec</span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((m, i) => (
              <div key={i} className={cn('flex gap-2.5', m.mine && 'flex-row-reverse')}>
                <div className="flex size-7 shrink-0 items-center justify-center bg-paper-2 font-mono text-[8px] text-ink">
                  {m.initials}
                </div>
                <div className={cn('max-w-[80%]', m.mine && 'text-right')}>
                  <div className={cn('flex items-baseline gap-2', m.mine && 'flex-row-reverse')}>
                    <span className="text-[11px] font-medium text-ink">{m.from}</span>
                    <span className="font-mono text-[9px] text-muted">{m.time}</span>
                  </div>
                  <div
                    className={cn(
                      'mt-1 inline-block border px-3 py-2 text-left text-[13px] leading-relaxed',
                      m.mine ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper text-ink-2',
                    )}
                  >
                    {m.text}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={send} className="flex items-center gap-2 border-t border-rule bg-paper-2 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message # Downtown…"
              className="h-10 flex-1 border border-rule bg-white px-3 text-[13px] outline-none focus:border-ink"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex size-10 items-center justify-center bg-ink text-paper transition-colors hover:bg-orange active:translate-y-px"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
