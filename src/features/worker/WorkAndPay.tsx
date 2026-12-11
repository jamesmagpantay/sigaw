import { format, formatDuration, intervalToDuration } from 'date-fns'
import { CheckCircle2, ChevronRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { peso } from '@/lib/money'
import { byPeriodDesc } from '@/lib/payPeriod'
import { useSession } from '@/store/session'

const took = (a: string, b: string) => formatDuration(intervalToDuration({ start: new Date(a), end: new Date(b) }), { format: ['days', 'hours'], zero: false }) || 'under an hour'
const card = 'scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface'

/** Everything the worker looks back on: pay slips and finished jobs. */
export default function WorkAndPay() {
  const user = useSession((s) => s.user)!
  const pay = useQuery(() => api.listPayroll({ worker_id: user.user_id }), [user.user_id])
  const work = useQuery(() => api.listReports({ worker_id: user.user_id }), [user.user_id])
  const slips = [...(pay.data ?? [])].sort((a, b) => byPeriodDesc(a.pay_period, b.pay_period))
  const pending = slips.find((p) => p.status === 'pending')
  const received = slips.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)
  const done = (work.data ?? []).filter((r) => r.assignment?.worker_id === user.user_id && r.assignment.resolved_at)
    .sort((a, b) => b.assignment!.resolved_at!.localeCompare(a.assignment!.resolved_at!))

  return (
    <>
      <PageHeader title="Work and pay" description="Your pay slips and the jobs you finished." />
      <div className="grid items-start gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="pay-title">
          <h2 id="pay-title" className="mb-3 text-lg">Pay</h2>
          {pay.error ? <ErrorState message={pay.error} onRetry={pay.reload} />
            : !pay.data ? <ListSkeleton rows={3} />
            : slips.length === 0 ? <EmptyState title="No pay slips yet" body="Your pay periods appear here once the LGU creates them." />
            : <>
                <div className="mb-3 text-ink-2">
                  {pending && <p className="mb-1"><span className="tnum block font-display text-2xl font-semibold text-ink">{peso(pending.amount)}</span>Next payment, waiting for the admin.</p>}
                  <p>Received to date: <strong className="tnum text-ink">{peso(received)}</strong></p>
                </div>
                <ul className={card}>
                  {slips.map((p) => {
                    const paid = p.status === 'paid'
                    const Icon = paid ? CheckCircle2 : Clock
                    return (
                      <li key={p.payroll_id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <span className="min-w-0">
                          <span className="block font-medium">{p.pay_period}</span>
                          <span className={cn('flex items-center gap-1.5 text-sm', paid ? 'text-st-resolved' : 'text-st-pending')}>
                            <Icon className="size-4" aria-hidden="true" />{paid ? `Paid${p.paid_at ? ` ${format(new Date(p.paid_at), 'MMM d, yyyy')}` : ''}` : 'Pending'}
                          </span>
                        </span>
                        <span className="tnum shrink-0 font-semibold">{peso(p.amount)}</span>
                      </li>
                    )
                  })}
                </ul>
              </>}
        </section>

        <section aria-labelledby="done-title">
          <h2 id="done-title" className="mb-3 text-lg">Finished jobs {work.data && <span className="tnum text-ink-3">({done.length})</span>}</h2>
          {work.error ? <ErrorState message={work.error} onRetry={work.reload} />
            : !work.data ? <ListSkeleton />
            : done.length === 0 ? <EmptyState title="No finished jobs yet" body="Jobs you resolve are listed here with the time they took." />
            : <ul className={card}>
                {done.map((r) => (
                  <li key={r.report_id}>
                    <Link to={`/worker/reports/${r.report_id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken/60">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{r.category.name}</span>
                        <span className="block text-sm text-ink-2">{[r.area?.area_name, format(new Date(r.assignment!.resolved_at!), 'MMM d, h:mm a'), `took ${took(r.assignment!.assigned_at, r.assignment!.resolved_at!)}`].filter(Boolean).join(' · ')}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>}
        </section>
      </div>
    </>
  )
}
