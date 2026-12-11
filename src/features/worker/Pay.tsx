import { useState } from 'react'
import { format } from 'date-fns'
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { PayrollView } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { Button, fieldClass } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { peso } from '@/lib/money'
import { byPeriodDesc } from '@/lib/payPeriod'
import { METHOD_LABEL, breakdownText, payAnswer } from '@/lib/payroll'
import { useSession } from '@/store/session'

/** The worker's pay slips, newest period first. A paid slip asks the worker to confirm they received it. */
export default function Pay() {
  const user = useSession((s) => s.user)!
  const pay = useQuery(() => api.listPayroll({ worker_id: user.user_id }), [user.user_id])
  const slips = [...(pay.data ?? [])].sort((a, b) => byPeriodDesc(a.pay_period, b.pay_period))
  const pending = slips.find((p) => p.status === 'pending')
  const received = slips.filter((p) => p.status === 'paid' && payAnswer(p) !== 'disputed').reduce((s, p) => s + p.amount, 0)
  const toConfirm = slips.filter((p) => p.status === 'paid' && payAnswer(p) === 'awaiting').length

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
              {toConfirm > 0 && <p role="status" className="mt-2 font-medium text-ink">Please confirm {toConfirm === 1 ? 'the payment' : `${toConfirm} payments`} below once you have the money.</p>}
            </div>
            <ul className="scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface">
              {slips.map((p) => <Slip key={p.payroll_id} slip={p} onChanged={pay.reload} />)}
            </ul>
          </>}
    </div>
  )
}

function Slip({ slip: p, onChanged }: { slip: PayrollView; onChanged: () => void }) {
  const paid = p.status === 'paid'
  const answer = payAnswer(p)
  const [disputing, setDisputing] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<string | null>(null)
  const Icon = paid ? CheckCircle2 : Clock

  async function respond(a: Parameters<typeof api.respondToPayment>[1]) {
    setBusy(true); setFail(null)
    try { await api.respondToPayment(p.payroll_id, a); setDisputing(false); setNote(''); onChanged() }
    catch { setFail('Your answer was not saved. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-medium">{p.pay_period}</span>
          <span className={cn('flex items-center gap-1.5 text-sm', paid ? 'text-st-resolved' : 'text-st-pending')}>
            <Icon className="size-4" aria-hidden="true" />{paid ? `Paid${p.paid_at ? ` ${format(new Date(p.paid_at), 'MMM d, yyyy')}` : ''}` : 'Pending'}
          </span>
        </span>
        <span className="tnum shrink-0 font-semibold">{peso(p.amount)}</span>
      </div>

      <p className="mt-1.5 text-sm text-ink-2">{breakdownText(p, peso)}</p>
      {paid && p.pay_method && <p className="text-sm text-ink-2">{METHOD_LABEL[p.pay_method]} · reference <span className="tnum font-medium text-ink">{p.pay_ref}</span></p>}

      {paid && answer === 'confirmed' && <p className="mt-2 flex items-center gap-1.5 text-sm text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />You confirmed receipt on {format(new Date(p.received_at!), 'MMM d, yyyy')}.</p>}
      {paid && answer === 'disputed' && (
        <div className="mt-2 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-danger"><AlertTriangle className="size-4" aria-hidden="true" />You reported a problem. The LGU can see it.</p>
          <p className="mt-0.5 text-ink-2">“{p.dispute_note}”</p>
          <Button variant="quiet" className="mt-2" loading={busy} onClick={() => respond({ received: true })}>Actually, I received it</Button>
        </div>
      )}
      {paid && answer === 'awaiting' && !disputing && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button loading={busy} onClick={() => respond({ received: true })}><CheckCircle2 className="size-4" aria-hidden="true" />I received this</Button>
          <Button variant="quiet" disabled={busy} onClick={() => setDisputing(true)}>Something is wrong</Button>
        </div>
      )}
      {paid && disputing && (
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (note.trim()) respond({ received: false, note }) }}>
          <label htmlFor={`d-${p.payroll_id}`} className="mb-1 block text-sm font-medium">What is wrong?</label>
          <textarea id={`d-${p.payroll_id}`} autoComplete="off" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The money has not arrived, or the amount is short by ₱500…" className={cn(fieldClass, 'py-2')} />
          <div className="mt-2 flex gap-2">
            <Button type="submit" disabled={!note.trim()} loading={busy}>Send to the LGU</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setDisputing(false); setNote('') }}>Cancel</Button>
          </div>
        </form>
      )}
      {fail && <p role="alert" className="mt-2 text-sm text-danger">{fail}</p>}
    </li>
  )
}
