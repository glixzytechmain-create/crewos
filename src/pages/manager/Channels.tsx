import { useState } from 'react'
import { Send } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { useCrewStore } from '@/lib/store'
import { formatClockTime } from '@/lib/mockApi'

export default function ManagerChannels() {
  const messages = useCrewStore((s) => s.messages)
  const employees = useCrewStore((s) => s.employees)
  const sendChat = useCrewStore((s) => s.sendChat)
  const [channel, setChannel] = useState<'downtown' | 'all' | 'managers'>('downtown')
  const [text, setText] = useState('')

  const list = messages.filter((m) => m.channelId === channel)

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    sendChat(channel, text.trim())
    setText('')
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Manager" title="Crew Channels" meta={`#${channel}`} />

      <div className="flex gap-2">
        {(['downtown', 'all', 'managers'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setChannel(c)}
            className={`min-h-[40px] border px-3 font-mono text-[11px] uppercase tracking-[0.08em] ${
              channel === c ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper text-muted'
            }`}
          >
            #{c}
          </button>
        ))}
      </div>

      <SectionCard title={`#${channel}`} eyebrow="Messages">
        <div className="space-y-3 max-h-[340px] overflow-y-auto mb-4">
          {list.map((m) => {
            const sender = employees.find((e) => e.id === m.senderId)
            return (
              <div key={m.id} className="border-b border-rule pb-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-ink">{sender?.name ?? m.senderId}</span>
                  <span className="font-mono text-[11px] text-muted">{formatClockTime(m.timestamp)}</span>
                </div>
                <p className="mt-0.5 text-[13px] text-ink-2">{m.text}</p>
              </div>
            )
          })}
        </div>
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Broadcast to #${channel}...`}
            className="flex-1 min-h-[44px] border border-rule bg-paper px-3 text-[14px] text-ink"
          />
          <button
            type="submit"
            className="flex min-h-[44px] items-center gap-1.5 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-paper"
          >
            <Send className="size-3.5" />
            Send
          </button>
        </form>
      </SectionCard>
    </div>
  )
}
