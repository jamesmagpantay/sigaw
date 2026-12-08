import { format } from 'date-fns'
import { CheckCircle2, Clock } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { byPeriodDesc } from '@/lib/payPeriod'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'

export const peso = (n: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n)

export default function WorkerPayroll() {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useQuery(() => api.listPayroll({ worker_id: user.user_id }), [user.user_id])
  const rows = [...(data ?? [])].sort((a, b) => byPeriodDesc(a.pay_period, b.pay_period))
  const pending = rows.find((p) => p.status === 'pending')
  const paidTotal = rows.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)

  return (
    <>
      <PageHeader title="Payroll" description="Your digital pay slips. Payments are issued by the LGU admin each pay period." />
      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <ListSkeleton rows={3} />
        : rows.length === 0 ? <EmptyState title="No payroll yet" body="Your pay periods will appear here once the LGU creates them." />
        : <>
            {pending && <p className="mb-4 rounded-lg bg-st-pending-bg px-4 py-3 text-st-pending">Next payment: <strong className="tnum">{peso(pending.amount)}</strong> for {pending.pay_period}, waiting for the admin to process it.</p>}
            <div className="overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2"><tr>{['Pay period', 'Amount', 'Status', 'Paid on'].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {rows.map((p) => (
                    <tr key={p.payroll_id}>
                      <td className="px-4 py-3 font-medium">{p.pay_period}</td>
                      <td className="tnum px-4 py-3">{peso(p.amount)}</td>
                      <td className="px-4 py-3">{p.status === 'paid'
                        ? <span className="inline-flex items-center gap-1.5 text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />Paid</span>
                        : <span className="inline-flex items-center gap-1.5 text-st-pending"><Clock className="size-4" aria-hidden="true" />Pending</span>}</td>
                      <td className="tnum px-4 py-3 text-ink-2">{p.paid_at ? format(new Date(p.paid_at), 'MMM d, yyyy') : 'Not yet'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-ink-2">Received to date: <strong className="tnum text-ink">{peso(paidTotal)}</strong></p>
          </>}
    </>
  )
}
