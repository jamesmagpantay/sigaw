import { useState } from 'react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { ReportRow } from '@/components/ReportRow'
import { ButtonLink } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'

export default function MyReports() {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useQuery(() => api.listReports({ user_id: user.user_id }), [user.user_id])
  const [filter, setFilter] = useState<ReportStatus | 'all'>('all')
  const shown = data?.filter((r) => filter === 'all' || r.status === filter)
  const tabs: ('all' | ReportStatus)[] = ['all', ...STATUS_ORDER]

  return (
    <>
      <PageHeader title="My reports" description="Everything you have reported, newest first." actions={<ButtonLink to="/citizen/report/new" variant="signal">Report a hazard</ButtonLink>} />
      <div role="tablist" aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const n = t === 'all' ? data?.length : data?.filter((r) => r.status === t).length
          return (
            <button key={t} role="tab" aria-selected={filter === t} onClick={() => setFilter(t)}
              className={cn('rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', filter === t ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
              {t === 'all' ? 'All' : STATUS_META[t].label}{n !== undefined && <span className="tnum ml-1.5 opacity-75">{n}</span>}
            </button>
          )
        })}
      </div>
      {error ? <ErrorState message={error} onRetry={reload} />
        : !shown ? <ListSkeleton />
        : shown.length === 0 ? <EmptyState title={filter === 'all' ? 'No reports yet' : `No ${STATUS_META[filter].label.toLowerCase()} reports`} body={filter === 'all' ? 'Your reports will appear here after you send one.' : 'Try another status filter.'} />
        : <div className="scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface">
            {shown.map((r) => <ReportRow key={r.report_id} report={r} to={`/citizen/reports/${r.report_id}`} />)}
          </div>}
    </>
  )
}
