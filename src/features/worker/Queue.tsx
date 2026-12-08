import { formatDistanceToNowStrict } from 'date-fns'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { ReportRow } from '@/components/ReportRow'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'

/** Reports whose latest assignment is this worker's. */
export const useMyAssignments = (workerId: string) =>
  useQuery(async () => (await api.listReports({ worker_id: workerId })).filter((r) => r.assignment?.worker_id === workerId), [workerId])

export default function WorkerQueue() {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useMyAssignments(user.user_id)
  const active = (data ?? []).filter((r) => r.status !== 'resolved').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const oldest = active[0]

  return (
    <>
      <PageHeader title="My queue" description={data ? (active.length ? `${active.length} report${active.length === 1 ? '' : 's'} waiting for you, oldest first.` : 'You are all caught up.') : undefined} />
      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <ListSkeleton />
        : active.length === 0 ? <EmptyState title="Nothing assigned" body="New assignments from the LGU admin will show up here and in your notifications." />
        : <>
            {oldest && <p className="mb-3 text-sm text-ink-2">Longest waiting: <strong className="text-ink">{oldest.category.name}</strong>, reported {formatDistanceToNowStrict(new Date(oldest.created_at))} ago.</p>}
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {active.map((r) => <ReportRow key={r.report_id} report={r} to={`/worker/reports/${r.report_id}`} />)}
            </div>
          </>}
    </>
  )
}
