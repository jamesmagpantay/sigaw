import { format } from 'date-fns'
import { CheckCircle2, Clock } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { peso } from '@/lib/money'
import { byPeriodDesc } from '@/lib/payPeriod'
import { useSession } from '@/store/session'

/** The worker's pay slips, newest period first. */
export default function Pay() {
  const user = useSession((s) => s.user)!
  const pay = useQuery(() => api.listPayroll({ worker_id: user.user_id }), [user.user_id])
  const slips = [...(pay.data ?? [])].sort((a, b) => byPeriodDesc(a.pay_period, b.pay_period))
  const pending = slips.find((p) => p.status === 'pending')
  const received = slips.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)

  return (
    <div className="max-w-2xl">
      <PageHeader title="Pay" description="What you have been paid and what is coming." />
      {pay.error ? <ErrorState message={pay.error} onRetry={pay.reload} />
        : !pay.data ? <ListSkeleton rows={3} />
        : slips.length === 0 ? <EmptyState title="No pay slips yet" body="Your pay periods appear here once the LGU creates them." />
        : <>
            <div className="mb-4 text-ink-2">
              {pending && <p className="mb-1"><span className="tnum block font-display text-2xl font-semibold text-ink">{peso(pending.amount)}</span>Next payment, waiting for the admin.</p>}
              <p>Received to date: <strong className="tnum text-ink">{peso(received)}</strong></p>
            </div>
            <ul className="scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface">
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
    </div>
  )
}
