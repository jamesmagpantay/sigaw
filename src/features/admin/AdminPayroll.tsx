import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { AlertTriangle, CheckCircle2, Clock, Plus, ReceiptText, Wallet } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { Button, fieldClass } from '@/components/ui'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { byPeriodDesc, nextPeriod } from '@/lib/payPeriod'
import { peso } from '@/lib/money'
import { METHOD_LABEL, REF_LABEL, breakdownText, payAnswer } from '@/lib/payroll'
import { cn } from '@/lib/cn'
import type { PayrollView } from '@/api'
import type { PayMethod } from '@/types'

interface Receipt { ref: string; method: PayMethod; period: string; at: Date; admin: string; lines: PayrollView[]; total: number }

export default function AdminPayroll() {
  const admin = useSession((s) => s.user)!
  const { data, error, reload } = useQuery(() => api.listPayroll())
  const areas = useQuery(() => api.listAreas())
  const [picked, setPicked] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [method, setMethod] = useState<PayMethod>('gcash')
  const [ref, setRef] = useState('')

  const periods = useMemo(() => [...new Set((data ?? []).map((p) => p.pay_period))].sort(byPeriodDesc), [data])
  const period = picked && periods.includes(picked) ? picked : periods[0]
  const rows = useMemo(() => (data ?? []).filter((p) => p.pay_period === period).sort((a, b) => a.worker.full_name.localeCompare(b.worker.full_name)), [data, period])
  const due = rows.filter((r) => r.status === 'pending')
  const dueTotal = due.reduce((s, r) => s + r.amount, 0)
  const disputed = rows.filter((r) => payAnswer(r) === 'disputed')
  const unconfirmed = rows.filter((r) => r.status === 'paid' && payAnswer(r) === 'awaiting').length
  const zone = (id: string | null) => areas.data?.find((a) => a.area_id === id)?.area_name ?? 'No zone'
  const suggestion = periods[0] ? nextPeriod(periods[0]) : ''
  const nextLabel = next ?? suggestion

  async function run() {
    setBusy(true); setFail(null)
    const lines = due
    try {
      await api.processPayroll(admin.user_id, period, { method, ref: ref.trim() })
      setReceipt({ ref: ref.trim(), method, period, at: new Date(), admin: admin.full_name, lines, total: dueTotal })
      setConfirming(false); setRef('')
    } catch { setFail('Payroll was not processed. Nothing was marked as paid. Try again.') }
    finally { setBusy(false) }
  }

  async function openPeriod() {
    setBusy(true); setFail(null)
    try { await api.openPayPeriod(admin.user_id, nextLabel.trim()); setPicked(nextLabel.trim()); setNext(null) }
    catch { setFail('Could not open the new pay period. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Payroll" description="Review each pay period and pay all workers in one step. Workers see the result in their own payroll page." />
      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? <Skeleton className="h-96" /> : periods.length === 0 ? (
        <EmptyState title="No pay periods yet" body="Open a pay period to create a pending payment for every worker." />
      ) : (
        <>
          <div role="tablist" aria-label="Pay period" className="mb-5 flex flex-wrap items-center gap-2">
            {periods.map((p) => {
              const pending = data.some((r) => r.pay_period === p && r.status === 'pending')
              return (
                <button key={p} role="tab" aria-selected={p === period} onClick={() => { setPicked(p); setConfirming(false); setReceipt(null) }}
                  className={cn('inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', p === period ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
                  {p}{pending && <span className={cn('size-2 rounded-full', p === period ? 'bg-white' : 'bg-st-pending')} title="Has pending payments" aria-label="has pending payments" />}
                </button>
              )
            })}
          </div>

          {receipt && receipt.period === period ? (
            <section aria-labelledby="rcpt" className="mb-6 max-w-2xl rounded-lg border border-st-resolved/40 bg-surface p-6">
              <div className="flex items-start gap-3">
                <ReceiptText className="mt-0.5 size-6 text-st-resolved" strokeWidth={1.75} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h2 id="rcpt" className="text-lg">Payroll processed</h2>
                  <p className="text-sm text-ink-2">{receipt.period} · {format(receipt.at, 'MMM d, yyyy, h:mm a')} · issued by {receipt.admin}</p>
                </div>
              </div>
              <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
                {receipt.lines.map((l) => <div key={l.payroll_id} className="flex justify-between py-2"><dt>{l.worker.full_name}</dt><dd className="tnum">{peso(l.amount)}</dd></div>)}
                <div className="flex justify-between py-2.5 font-semibold"><dt>Total paid</dt><dd className="tnum">{peso(receipt.total)}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-ink-3">{METHOD_LABEL[receipt.method]} · reference <span className="tnum font-medium text-ink-2">{receipt.ref}</span>. Demo data: no money moved and no bank or e-wallet was contacted. Each worker is asked to confirm they received it.</p>
              <Button variant="quiet" className="mt-4" onClick={() => setReceipt(null)}>Done</Button>
            </section>
          ) : due.length > 0 ? (
            <section className="mb-6 max-w-2xl rounded-lg border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 font-semibold"><Clock className="size-4 text-st-pending" aria-hidden="true" />{due.length} {due.length === 1 ? 'worker' : 'workers'} waiting to be paid</p>
                  <p className="mt-0.5 text-sm text-ink-2">Total <strong className="tnum text-ink">{peso(dueTotal)}</strong> for {period}</p>
                </div>
                {!confirming && <Button onClick={() => setConfirming(true)}><Wallet className="size-4" aria-hidden="true" />Process payroll</Button>}
              </div>
              {confirming && (
                <form className="mt-4 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (ref.trim()) run() }}>
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium">How was it paid?</legend>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => (
                        <label key={m} className={cn('inline-flex h-10 cursor-pointer items-center rounded-md border px-4 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600/40', method === m ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
                          <input type="radio" name="pay-method" value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />{METHOD_LABEL[m]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="mt-3">
                    <label htmlFor="pay-ref" className="mb-1 block text-sm font-medium">{REF_LABEL[method]}</label>
                    <input id="pay-ref" autoComplete="off" spellCheck={false} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. 1234 567 890…" className={cn(fieldClass, 'tnum h-10 max-w-xs')} aria-describedby="pay-ref-hint" />
                    <p id="pay-ref-hint" className="mt-1 text-xs text-ink-3">Workers and auditors can check this number against the payment record. Required.</p>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <Button type="button" variant="ghost" onClick={() => { setConfirming(false); setRef('') }} disabled={busy}>Cancel</Button>
                    <Button type="submit" loading={busy} disabled={!ref.trim()}>{busy ? 'Processing' : `Mark ${peso(dueTotal)} as paid`}</Button>
                  </div>
                </form>
              )}
            </section>
          ) : (
            <p className="mb-6 flex items-center gap-2 text-st-resolved"><CheckCircle2 className="size-5" aria-hidden="true" />Everyone is paid for {period}.</p>
          )}
          {fail && <div className="mb-4 max-w-2xl"><ErrorState message={fail} /></div>}

          {disputed.length > 0 && <p role="status" className="mb-3 flex max-w-2xl items-center gap-2 font-semibold text-danger"><AlertTriangle className="size-5" aria-hidden="true" />{disputed.length} {disputed.length === 1 ? 'payment is' : 'payments are'} disputed by the worker. Check the reference and talk to them.</p>}
          {unconfirmed > 0 && <p className="mb-3 max-w-2xl text-sm text-ink-2">{unconfirmed} paid {unconfirmed === 1 ? 'worker has' : 'workers have'} not confirmed receipt yet.</p>}
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2"><tr>{['Worker', 'Zone', 'How it was worked out', 'Net pay', 'Status', 'Worker confirmed'].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.payroll_id}>
                    <td className="px-4 py-3 font-medium">{r.worker.full_name}</td>
                    <td className="px-4 py-3 text-ink-2">{zone(r.worker.area_id)}</td>
                    <td className="px-4 py-3 text-ink-2">{breakdownText(r, peso)}</td>
                    <td className="tnum px-4 py-3 font-semibold">{peso(r.amount)}</td>
                    <td className="px-4 py-3">{r.status === 'paid'
                      ? <>
                          <span className="inline-flex items-center gap-1.5 text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />Paid {r.paid_at ? format(new Date(r.paid_at), 'MMM d') : ''}</span>
                          <span className="block text-xs text-ink-3">{r.pay_method ? METHOD_LABEL[r.pay_method] : ''} · <span className="tnum">{r.pay_ref}</span></span>
                        </>
                      : <span className="inline-flex items-center gap-1.5 text-st-pending"><Clock className="size-4" aria-hidden="true" />Pending</span>}</td>
                    <td className="px-4 py-3">{r.status !== 'paid' ? <span className="text-ink-3">Not paid yet</span> : (() => {
                      const a = payAnswer(r)
                      return a === 'confirmed'
                        ? <span className="inline-flex items-center gap-1.5 text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />Received {format(new Date(r.received_at!), 'MMM d')}</span>
                        : a === 'disputed'
                          ? <><span className="inline-flex items-center gap-1.5 font-semibold text-danger"><AlertTriangle className="size-4" aria-hidden="true" />Disputed</span><span className="block max-w-56 text-xs text-ink-2">“{r.dispute_note}”</span></>
                          : <span className="inline-flex items-center gap-1.5 text-ink-3"><Clock className="size-4" aria-hidden="true" />Not yet</span>
                    })()}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line bg-sunken/40 font-semibold">
                <tr><td className="px-4 py-2.5" colSpan={3}>Total</td><td className="tnum px-4 py-2.5">{peso(rows.reduce((s, r) => s + r.amount, 0))}</td><td colSpan={2} /></tr>
              </tfoot>
            </table>
          </div>

          <section className="mt-8 max-w-2xl" aria-labelledby="np">
            <h2 id="np" className="text-base">Open the next pay period</h2>
            <p className="mt-0.5 text-sm text-ink-2">Creates a pending payment for every worker, using each worker’s latest amount.</p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div><label htmlFor="np-in" className="mb-1 block text-sm font-medium">Period label</label>
                <input autoComplete="off" id="np-in" value={nextLabel} onChange={(e) => setNext(e.target.value)} placeholder="e.g. Dec 1–15, 2026…" className={cn(fieldClass, 'h-10 w-56')} /></div>
              <Button variant="quiet" disabled={!nextLabel.trim() || periods.includes(nextLabel.trim())} loading={busy} onClick={openPeriod}><Plus className="size-4" aria-hidden="true" />Open period</Button>
            </div>
          </section>
        </>
      )}
    </>
  )
}
