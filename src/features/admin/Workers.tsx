import { Link } from 'react-router-dom'
import { CheckCircle2, Clock } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { byPeriodDesc } from '@/lib/payPeriod'
import { peso } from '@/lib/money'

export default function AdminWorkers() {
  const workers = useQuery(() => api.listWorkers())
  const payroll = useQuery(() => api.listPayroll())

  const latest = (id: string) => (payroll.data ?? []).filter((p) => p.worker_id === id).sort((a, b) => byPeriodDesc(a.pay_period, b.pay_period))[0]

  return (
    <>
      <PageHeader title="Workers" description="Who is on the crew, how busy they are, and whether their latest pay period is settled." />
      {workers.error ? <ErrorState message={workers.error} onRetry={workers.reload} />
        : !workers.data ? <Skeleton className="h-72" />
        : workers.data.length === 0 ? <EmptyState title="No workers yet" body="Worker accounts will be listed here." />
        : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="stack-table w-full min-w-[50rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2">
                <tr>{['Worker', 'Zone', 'Open jobs', 'Resolved', 'Latest pay', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-2.5">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...workers.data].sort((a, b) => b.open - a.open).map((w) => {
                  const pay = latest(w.user_id)
                  return (
                    <tr key={w.user_id} className="hover:bg-sunken/60">
                      <td data-primary className="px-4 py-3"><p className="font-semibold">{w.full_name}</p><p className="text-xs text-ink-3">{w.email}</p></td>
                      <td data-label="Zone" className="px-4 py-3 text-ink-2">{w.area?.area_name ?? 'No zone'}</td>
                      <td data-label="Open jobs" className="tnum px-4 py-3 font-semibold">{w.open}</td>
                      <td data-label="Resolved" className="tnum px-4 py-3 text-ink-2">{w.resolved}</td>
                      <td data-label="Latest pay" className="px-4 py-3">{pay ? (
                        <span className={`inline-flex items-center gap-1.5 ${pay.status === 'paid' ? 'text-st-resolved' : 'text-st-pending'}`}>
                          {pay.status === 'paid' ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <Clock className="size-4" aria-hidden="true" />}
                          <span className="tnum">{peso(pay.amount)}</span> {pay.status === 'paid' ? 'paid' : 'pending'}
                        </span>) : <span className="text-ink-3">No payroll</span>}
                      </td>
                      <td data-action className="px-4 py-3 text-right">
                        <Link to={`/admin/reports?worker=${w.user_id}`} className="touch-link rounded-md px-3 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50">
                          View jobs<span className="sr-only"> for {w.full_name}</span>
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
    </>
  )
}
