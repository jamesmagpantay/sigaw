import { useMemo, useState } from 'react'
import { AlertTriangle, Clock, Plus, ReceiptText, Wallet } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { Button, fieldClass } from '@/components/ui'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { byPeriodDesc, isValidPeriod, nextPeriod } from '@/lib/payPeriod'
import { dateTimeYear, shortDate } from '@/lib/format'
import { peso } from '@/lib/money'
import { METHOD_LABEL, REF_LABEL, breakdownText, netPay, payAnswer } from '@/lib/payroll'
import { cn } from '@/lib/cn'
import type { PayrollView } from '@/api'
import type { PayMethod } from '@/types'

interface Receipt { method: PayMethod; period: string; at: Date; admin: string; lines: { id: string; name: string; amount: number; ref: string }[]; total: number }
/** What the LGU types for one worker before paying: the days and deductions can differ from the default full period. */
interface Entry { days: string; deductions: string; ref: string }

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
  const [entries, setEntries] = useState<Record<string, Entry>>({})

  const periods = useMemo(() => [...new Set((data ?? []).map((p) => p.pay_period))].sort(byPeriodDesc), [data])
  const period = picked && periods.includes(picked) ? picked : periods[0]
  const rows = useMemo(() => (data ?? []).filter((p) => p.pay_period === period).sort((a, b) => a.worker.full_name.localeCompare(b.worker.full_name)), [data, period])
  const due = rows.filter((r) => r.status === 'pending')
  const entryOf = (r: PayrollView): Entry => entries[r.payroll_id] ?? { days: String(r.days_worked), deductions: String(r.deductions), ref: '' }
  const setEntry = (r: PayrollView, patch: Partial<Entry>) => setEntries((e) => ({ ...e, [r.payroll_id]: { ...entryOf(r), ...patch } }))
  const toNum = (t: string) => (t.trim() === '' ? NaN : Number(t))
  /** Each due worker with what will be paid. Ready means a reference is typed and the numbers make sense. */
  const lines = due.map((r) => {
    const e = entryOf(r)
    const days = toNum(e.days), ded = toNum(e.deductions)
    const net = Number.isFinite(days) && Number.isFinite(ded) ? netPay(days, r.daily_rate, ded) : NaN
    const problem = !Number.isFinite(days) || days < 0 || days > 31 ? 'Days must be between 0 and 31.' : !Number.isFinite(ded) || ded < 0 ? 'Deductions cannot be negative.' : net < 0 ? 'Deductions are more than the pay.' : null
    return { r, e, days, ded, net, problem, ready: !!e.ref.trim() && !problem }
  })
  const readyLines = lines.filter((l) => l.ready)
  const readyTotal = readyLines.reduce((s, l) => s + l.net, 0)
  const anyProblem = lines.some((l) => l.e.ref.trim() && l.problem)
  const dueTotal = due.reduce((s, r) => s + r.amount, 0)
  const disputed = rows.filter((r) => payAnswer(r) === 'disputed')
  const unconfirmed = rows.filter((r) => r.status === 'paid' && payAnswer(r) === 'awaiting').length
  const zone = (id: string | null) => areas.data?.find((a) => a.area_id === id)?.area_name ?? 'No zone'
  const suggestion = periods[0] ? nextPeriod(periods[0]) : ''
  const nextLabel = next ?? suggestion
  const periodOk = isValidPeriod(nextLabel)

  async function run() {
    if (!readyLines.length || anyProblem) return
    setBusy(true); setFail(null)
    try {
      await api.processPayroll(admin.user_id, period, method, readyLines.map((l) => ({ payroll_id: l.r.payroll_id, days_worked: l.days, daily_rate: l.r.daily_rate, deductions: l.ded, ref: l.e.ref.trim() })))
      setReceipt({ method, period, at: new Date(), admin: admin.full_name, total: readyTotal,
        lines: readyLines.map((l) => ({ id: l.r.payroll_id, name: l.r.worker.full_name, amount: l.net, ref: l.e.ref.trim() })) })
      setConfirming(false); setEntries({})
    } catch (e) { setFail(e instanceof Error && e.message ? e.message : 'Payroll was not processed. Nothing was marked as paid. Try again.'); reload() }
    finally { setBusy(false) }
  }

  async function openPeriod() {
    setBusy(true); setFail(null)
    try { await api.openPayPeriod(admin.user_id, nextLabel.trim()); setPicked(nextLabel.trim()); setNext(null) }
    catch (e) { setFail(e instanceof Error && e.message ? e.message : 'Could not open the new pay period. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Payroll" description="Pay everyone for a period in one step, then see who has confirmed receiving it." />
      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? <Skeleton className="h-96" /> : periods.length === 0 ? (
        <EmptyState title="No pay periods yet" body="Open a pay period to create a pending payment for every worker." />
      ) : (
        <>
          <div role="tablist" aria-label="Pay period" className="mb-5 flex flex-wrap items-center gap-2">
            {periods.map((p) => {
              const pending = data.some((r) => r.pay_period === p && r.status === 'pending')
              return (
                <button key={p} role="tab" aria-selected={p === period} onClick={() => { setPicked(p); setConfirming(false); setReceipt(null); setEntries({}) }}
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
                  <p className="text-sm text-ink-2">{receipt.period} · {dateTimeYear(receipt.at)} · issued by {receipt.admin}</p>
                </div>
              </div>
              <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
                {receipt.lines.map((l) => <div key={l.id} className="flex justify-between gap-4 py-2"><dt>{l.name}<span className="block text-xs text-ink-3">Ref. <span className="tnum">{l.ref}</span></span></dt><dd className="tnum">{peso(l.amount)}</dd></div>)}
                <div className="flex justify-between py-2.5 font-semibold"><dt>Total paid</dt><dd className="tnum">{peso(receipt.total)}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-ink-3">Paid by {METHOD_LABEL[receipt.method]}, each with its own reference. Demo data: no money moved and no bank or e-wallet was contacted. Each worker is asked to confirm they received it.</p>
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
                <form className="mt-4 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); void run() }}>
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
                  <p className="mt-4 text-sm text-ink-2">Each payment has its own {REF_LABEL[method].toLowerCase()}. Leave a reference empty to pay that worker later.</p>
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {lines.map(({ r, e, net, problem }) => (
                      <li key={r.payroll_id} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <p className="font-medium">{r.worker.full_name}</p>
                          <p className="tnum text-sm text-ink-2">{Number.isFinite(net) ? <>Net <strong className="text-ink">{peso(net)}</strong></> : 'Check the numbers'}</p>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-[6rem_6rem_minmax(0,1fr)]">
                          <div>
                            <label htmlFor={`d-${r.payroll_id}`} className="mb-1 block text-xs font-medium text-ink-2">Days × {peso(r.daily_rate)}</label>
                            <input id={`d-${r.payroll_id}`} name="days" type="number" inputMode="decimal" min={0} max={31} step={0.5} autoComplete="off" value={e.days} onChange={(ev) => setEntry(r, { days: ev.target.value })} className={cn(fieldClass, 'tnum h-10')} />
                          </div>
                          <div>
                            <label htmlFor={`x-${r.payroll_id}`} className="mb-1 block text-xs font-medium text-ink-2">Deductions (₱)</label>
                            <input id={`x-${r.payroll_id}`} name="deductions" type="number" inputMode="decimal" min={0} step={1} autoComplete="off" value={e.deductions} onChange={(ev) => setEntry(r, { deductions: ev.target.value })} className={cn(fieldClass, 'tnum h-10')} />
                          </div>
                          <div className="col-span-2 sm:col-span-1">
                            <label htmlFor={`r-${r.payroll_id}`} className="mb-1 block text-xs font-medium text-ink-2">{REF_LABEL[method]}</label>
                            <input id={`r-${r.payroll_id}`} name="reference" autoComplete="off" spellCheck={false} value={e.ref} onChange={(ev) => setEntry(r, { ref: ev.target.value })} placeholder="e.g. 1234 567 890…" className={cn(fieldClass, 'tnum h-10')} />
                          </div>
                        </div>
                        {problem && e.ref.trim() && <p role="alert" className="mt-1.5 text-sm text-danger">{problem}</p>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-ink-3">Workers and auditors can check each number against the payment record.</p>
                  <div className="mt-4 flex items-center gap-2">
                    <Button type="button" variant="ghost" onClick={() => { setConfirming(false); setEntries({}) }} disabled={busy}>Cancel</Button>
                    <Button type="submit" loading={busy} disabled={!readyLines.length || anyProblem}>{busy ? 'Processing…' : readyLines.length ? `Mark ${readyLines.length} ${readyLines.length === 1 ? 'payment' : 'payments'} paid · ${peso(readyTotal)}` : 'Add a reference to pay'}</Button>
                  </div>
                </form>
              )}
            </section>
          ) : (
            <p className="mb-6 text-ink-2">Everyone is paid for {period}.</p>
          )}
          {fail && <div className="mb-4 max-w-2xl"><ErrorState message={fail} /></div>}

          {disputed.length > 0 && <p role="status" className="mb-3 flex max-w-2xl items-center gap-2 font-semibold text-danger"><AlertTriangle className="size-5" aria-hidden="true" />{disputed.length} {disputed.length === 1 ? 'payment is' : 'payments are'} disputed by the worker. Check the reference and talk to them.</p>}
          {unconfirmed > 0 && <p className="mb-3 max-w-2xl text-sm text-ink-2">{unconfirmed} paid {unconfirmed === 1 ? 'worker has' : 'workers have'} not confirmed receipt yet.</p>}
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="stack-table w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2"><tr>{['Worker', 'Zone', 'Calculation', 'Net pay', 'Paid', 'Confirmed by worker'].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.payroll_id}>
                    <td data-primary className="px-4 py-3 font-medium">{r.worker.full_name}</td>
                    <td data-label="Zone" className="px-4 py-3 text-ink-2">{zone(r.worker.area_id)}</td>
                    <td data-label="Calculation" className="px-4 py-3 text-ink-2">{breakdownText(r, peso) || '–'}</td>
                    <td data-label="Net pay" className="tnum px-4 py-3 font-semibold">{peso(r.amount)}</td>
                    <td data-label="Paid" className="px-4 py-3">{r.status === 'paid'
                      ? <>{r.paid_at ? shortDate(r.paid_at) : 'Paid'}<span className="block text-xs text-ink-3">{[r.pay_method && METHOD_LABEL[r.pay_method], r.pay_ref].filter(Boolean).join(' · ')}</span></>
                      : <span className="text-ink-3">Pending</span>}</td>
                    <td data-label="Confirmed" className="px-4 py-3">{r.status !== 'paid' ? <span className="text-ink-3">–</span> : (() => {
                      const a = payAnswer(r)
                      return a === 'confirmed' ? <span className="text-st-resolved">Received {shortDate(r.received_at!)}</span>
                        : a === 'disputed' ? <><span className="inline-flex items-center gap-1.5 font-semibold text-danger"><AlertTriangle className="size-4" aria-hidden="true" />Disputed</span><span className="block max-w-56 text-xs text-ink-2">“{r.dispute_note}”</span></>
                        : <span className="text-ink-3">Not yet</span>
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
            <p className="mt-0.5 text-sm text-ink-2">Adds a pending payment for every worker at their latest daily rate.</p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="max-sm:w-full"><label htmlFor="np-in" className="mb-1 block text-sm font-medium">Period label</label>
                <input autoComplete="off" id="np-in" value={nextLabel} onChange={(e) => setNext(e.target.value)} placeholder="e.g. Dec 1–15, 2026…" aria-invalid={!!nextLabel.trim() && !periodOk} aria-describedby="np-hint" className={cn(fieldClass, 'h-10 w-full sm:w-56')} /></div>
              <Button variant="quiet" disabled={!periodOk || periods.includes(nextLabel.trim())} loading={busy} onClick={openPeriod}><Plus className="size-4" aria-hidden="true" />Open period</Button>
            </div>
            <p id="np-hint" className={cn('mt-2 text-sm', nextLabel.trim() && !periodOk ? 'text-danger' : 'text-ink-3')}>{nextLabel.trim() && !periodOk ? 'Use the 1st–15th or the 16th to the last day, like “Dec 16–31, 2026”.' : periods.includes(nextLabel.trim()) ? 'That period is already open.' : 'Pay periods are the 1st–15th and the 16th to the end of the month.'}</p>
          </section>
        </>
      )}
    </>
  )
}
