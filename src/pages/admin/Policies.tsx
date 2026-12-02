import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { useCrewStore } from '@/lib/store'

export default function AdminPolicies() {
  const policies = useCrewStore((s) => s.policies)
  const updatePolicies = useCrewStore((s) => s.updatePolicies)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title="Security & Check-In Policies" meta="Org-wide rules" />
      <SectionCard title="Verification thresholds" eyebrow="Configurable">
        <div className="space-y-4 max-w-lg">
          <div className="flex items-center justify-between border-b border-rule pb-3">
            <div>
              <div className="text-[14px] font-medium text-ink">ManagerKey TTL (seconds)</div>
              <div className="text-[12px] text-muted">How long a one-time PIN remains valid</div>
            </div>
            <input
              type="number"
              min={30}
              max={180}
              value={policies.keyTtlSeconds}
              onChange={(e) => updatePolicies({ keyTtlSeconds: Number(e.target.value) })}
              className="w-24 min-h-[40px] border border-rule bg-paper px-2 text-right font-mono text-[14px]"
            />
          </div>
          <div className="flex items-center justify-between border-b border-rule pb-3">
            <div>
              <div className="text-[14px] font-medium text-ink">Max GPS accuracy (meters)</div>
              <div className="text-[12px] text-muted">Rejects check-ins with worse GPS accuracy</div>
            </div>
            <input
              type="number"
              min={5}
              max={50}
              value={policies.requireGpsAccuracyMeters}
              onChange={(e) => updatePolicies({ requireGpsAccuracyMeters: Number(e.target.value) })}
              className="w-24 min-h-[40px] border border-rule bg-paper px-2 text-right font-mono text-[14px]"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-medium text-ink">Allow offline queued check-in</div>
              <div className="text-[12px] text-muted">Issues signed offline token for later reconciliation</div>
            </div>
            <input
              type="checkbox"
              checked={policies.allowOfflineQueue}
              onChange={(e) => updatePolicies({ allowOfflineQueue: e.target.checked })}
              className="size-5 accent-orange"
            />
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
