import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore, getCheckedInEmployeeIds } from '@/lib/store'

export default function AdminPeople() {
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const events = useCrewStore((s) => s.events)
  const checkedIn = getCheckedInEmployeeIds(events)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title="People Directory" meta={`${employees.length} total crew & staff`} />
      <SectionCard title="All members" eyebrow="Roster">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-rule font-mono text-[11px] uppercase text-muted">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Site</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {employees.map((e) => {
                const site = sites.find((s) => s.id === e.siteId)
                const onShift = checkedIn.has(e.id)
                return (
                  <tr key={e.id}>
                    <td className="py-2.5 pr-3 font-medium text-ink">{e.name}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{e.roleTitle}</td>
                    <td className="py-2.5 pr-3 text-muted">{site?.name}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-muted">{e.deviceFingerprint}</td>
                    <td className="py-2.5">
                      <Tag tone={onShift ? 'green' : 'muted'}>{onShift ? 'On shift' : 'Off shift'}</Tag>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  )
}
