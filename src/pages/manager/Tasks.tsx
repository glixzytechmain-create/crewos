import { Check } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export default function ManagerTasks() {
  const tasks = useCrewStore((s) => s.tasks)
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const toggleTask = useCrewStore((s) => s.toggleTask)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Manager" title="Crew Tasks" meta={`${tasks.filter((t) => t.completed).length}/${tasks.length} complete`} />
      <SectionCard title="All site tasks" eyebrow="Checklist">
        <ul className="divide-y divide-rule">
          {tasks.map((t) => {
            const emp = employees.find((e) => e.id === t.assigneeId)
            const site = sites.find((s) => s.id === t.siteId)
            return (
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
                  <div>
                    <div className={cn('text-[14px]', t.completed ? 'line-through text-muted' : 'text-ink')}>
                      {t.title}
                    </div>
                    <div className="font-mono text-[11px] text-muted">
                      {emp?.name} · {site?.name}
                    </div>
                  </div>
                </button>
                {t.priority === 'high' && <Tag tone="orange">Priority</Tag>}
              </li>
            )
          })}
        </ul>
      </SectionCard>
    </div>
  )
}
