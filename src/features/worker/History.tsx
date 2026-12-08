import { format, formatDuration, intervalToDuration } from 'date-fns'
import { Link } from 'react-router-dom'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { useMyAssignments } from '@/features/worker/Queue'

const took = (a: string, b: string) => formatDuration(intervalToDuration({ start: new Date(a), end: new Date(b) }), { format: ['days', 'hours'], zero: false }) || 'under an hour'

export default function History() {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useMyAssignments(user.user_id)
  const done = (data ?? []).filter((r) => r.assignment?.resolved_at).sort((a, b) => b.assignment!.resolved_at!.localeCompare(a.assignment!.resolved_at!))

  return (
    <>
      <PageHeader title="Work history" description={data ? `${done.length} resolved report${done.length === 1 ? '' : 's'}.` : undefined} />
      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <ListSkeleton />
        : done.length === 0 ? <EmptyState title="No finished jobs yet" body="Reports you resolve will be listed here with the time they took." />
        : <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2"><tr>{['Report', 'Zone', 'Resolved', 'Time taken'].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {done.map((r) => (
                  <tr key={r.report_id} className="hover:bg-sunken/60">
                    <td className="px-4 py-3"><Link to={`/worker/reports/${r.report_id}`} className="touch-link font-semibold text-brand-700 underline-offset-2 hover:underline">{r.category.name}</Link><p className="line-clamp-1 text-ink-2">{r.description}</p></td>
                    <td className="px-4 py-3 text-ink-2">{r.area?.area_name}</td>
                    <td className="tnum px-4 py-3 text-ink-2">{format(new Date(r.assignment!.resolved_at!), 'MMM d, h:mm a')}</td>
                    <td className="px-4 py-3 text-ink-2">{took(r.assignment!.assigned_at, r.assignment!.resolved_at!)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
    </>
  )
}
