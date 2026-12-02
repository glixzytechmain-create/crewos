import { useState } from 'react'
import { Check } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore, TODAY_STR } from '@/lib/store'
import { cn } from '@/lib/utils'

export default function EmployeeTasks() {
  const tasks = useCrewStore((s) => s.tasks)
  const toggleTask = useCrewStore((s) => s.toggleTask)
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all')

  const myTasks = tasks.filter((t) => t.assigneeId === 'emp-1' && t.shiftDate === TODAY_STR)
  const filtered = myTasks.filter((t) =>
    filter === 'all' ? true : filter === 'open' ? !t.completed : t.completed
  )

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Employee"
        title="Shift Tasks"
        meta={`${myTasks.filter((t) => t.completed).length} of ${myTasks.length} completed`}
        actions={
          <div className="flex border border-rule bg-paper">
            {(['all', 'open', 'done'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  'min-h-[36px] px-3 font-mono text-[11px] uppercase tracking-[0.08em]',
                  filter === f ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                )}
              >
                {f}
              </button>
            ))}
          </div>
        }
      />

      <SectionCard title="Assigned checklist" eyebrow="Downtown Site">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">No tasks match this filter.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {filtered.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => toggleTask(t.id)}
                  className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center border',
                      t.completed ? 'border-green bg-green text-white' : 'border-rule-2 bg-white'
                    )}
                  >
                    {t.completed && <Check className="size-3.5" />}
                  </span>
                  <span className={cn('text-[14px]', t.completed ? 'line-through text-muted' : 'text-ink')}>
                    {t.title}
                  </span>
                </button>
                {t.priority === 'high' && <Tag tone="orange">Priority</Tag>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}
