import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { useCrewStore, getCheckedInEmployeeIds } from '@/lib/store'
import { exportAttendanceCsv } from '@/lib/mockApi'

export default function ManagerReports() {
  const state = useCrewStore()
  const [disputeSummary, setDisputeSummary] = useState<string | null>(null)
  const checkedIn = getCheckedInEmployeeIds(state.events)

  const chartData = state.sites.map((site) => {
    const onSite = state.employees.filter((e) => e.siteId === site.id && checkedIn.has(e.id)).length
    return {
      name: site.code,
      verified: onSite,
      target: site.activeCrewTarget,
    }
  })

  const handleDownloadCsv = () => {
    const csv = exportAttendanceCsv(state)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'crewoss-attendance-2026-12-02.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDisputeSummary = () => {
    const flagged = state.anomalies.filter((a) => a.status === 'open')
    const rejected = state.events.filter((e) => e.status === 'rejected')
    setDisputeSummary(
      `Payroll Dispute Audit (${new Date(state.clockMs).toISOString().slice(0, 10)}): ${checkedIn.size} verified shifts with signed receipts. ${flagged.length} open anomaly flag(s) and ${rejected.length} rejected attempt(s) excluded from payable hours.`
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Manager"
        title="Reports & Payroll"
        meta="Audit-backed exports"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDisputeSummary}
              className="flex min-h-[40px] items-center gap-1.5 border border-rule bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink hover:bg-paper-2"
            >
              <FileText className="size-3.5" />
              Dispute Summary
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex min-h-[40px] items-center gap-1.5 bg-ink px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-paper hover:bg-ink-2"
            >
              <Download className="size-3.5" />
              Export CSV
            </button>
          </div>
        }
      />

      {disputeSummary && (
        <div className="border border-orange bg-orange/10 p-4 text-[13px] text-ink">
          <div className="mono-label text-orange-2 mb-1">One-click Payroll Dispute Summary</div>
          <p>{disputeSummary}</p>
        </div>
      )}

      <SectionCard title="Verified crew vs target by site" eyebrow="Coverage chart">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" stroke="#575349" fontSize={12} />
              <YAxis stroke="#575349" fontSize={12} />
              <Tooltip />
              <Bar dataKey="verified" name="Verified" fill="#2e7d4f" />
              <Bar dataKey="target" name="Target" fill="#d6cfbe" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    </div>
  )
}
