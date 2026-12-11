import { useState } from 'react'
import { Check, CheckCircle2, MapPin, Wrench } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { PhotoGallery } from '@/components/PhotoGallery'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { Button } from '@/components/ui'
import { DeleteReport } from '@/components/DeleteReport'
import { ErrorState, Skeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { dateTime } from '@/lib/format'
import { jobMessage } from '@/lib/jobError'
import { nameList } from '@/lib/crew'
import { cityOfArea, cityOfReport } from '@/lib/nearby'

export function AssignPanel({ report, onAssigned, onDeleted }: { report: ReportView; onAssigned: (message: string) => void; onDeleted: () => void }) {
  const workers = useQuery(() => api.listWorkers())
  // Adding takes any number of workers at once; replacing swaps exactly one.
  const [picked, setPicked] = useState<string[]>([])
  // The crew member being swapped out, when the admin chose Replace instead of adding someone.
  const [replacing, setReplacing] = useState<string | null>(null)
  // The crew member the LGU is about to take off the job, waiting for a second tap to confirm.
  const [removing, setRemoving] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const resolved = report.status === 'resolved'
  const crew = report.assignments
  const onJob = new Set(crew.map((a) => a.worker_id))
  const out = crew.find((a) => a.worker_id === replacing)
  const city = cityOfReport(report)

  // Every city has its own workers, so only this city's are offered, never someone already on the job.
  const list = (workers.data ?? []).filter((w) => cityOfArea(w.area_id) === city && !onJob.has(w.user_id)).sort((a, b) =>
    Number(b.area_id === report.area_id) - Number(a.area_id === report.area_id) || a.open - b.open)

  const many = !replacing
  const toggle = (id: string) => setPicked((p) => (many ? (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]) : [id]))

  async function assign() {
    const chosen = picked.map((id) => list.find((x) => x.user_id === id)).filter((w): w is NonNullable<typeof w> => !!w)
    if (!chosen.length) return
    setBusy(true); setError(null)
    let added = 0
    try {
      if (replacing) await api.assignWorker(report.report_id, chosen[0].user_id, replacing)
      else for (const w of chosen) {
        if (crew.length || added) await api.addWorker(report.report_id, w.user_id)
        else await api.assignWorker(report.report_id, w.user_id, null)
        added++
      }
      const names = nameList(chosen.map((w) => w.full_name))
      onAssigned(replacing ? `${names} replaced ${out?.worker.full_name}. Both have been notified.`
        : crew.length ? `${names} added to the job. They have been notified.`
        : `Assigned to ${names}. They and the reporter have been notified.`)
    }
    catch (e) {
      // Some may already be on the job: keep only the ones that were not added, so a retry does not repeat them.
      setError(jobMessage(e) + (added ? ` ${added} of ${chosen.length} were added before this.` : ''))
      if (added) setPicked((p) => p.filter((id) => !chosen.slice(0, added).some((w) => w.user_id === id)))
      return
    }
    finally { setBusy(false) }
    setPicked([]); setReplacing(null)
  }

  async function takeOff(worker_id: string) {
    setBusy(true); setError(null)
    try {
      await api.removeWorker(report.report_id, worker_id)
      onAssigned(`${crew.find((a) => a.worker_id === worker_id)?.worker.full_name} was taken off the job and has been notified.`)
    } catch (e) { setError(jobMessage(e)) }
    finally { setBusy(false); setRemoving(null) }
  }

  const heading = replacing ? `Replace ${out?.worker.full_name}` : crew.length ? 'Add another worker' : 'Assign a worker'

  return (
    <div className="space-y-6 p-5">
      <PhotoGallery photos={report.photos} className="aspect-[16/9]" />
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-lg font-semibold">{report.category.name}</p>
          <StatusBadge status={report.status} />
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><MapPin className="size-4" aria-hidden="true" />{report.area?.area_name ?? 'Outside service area'} · {dateTime(report.created_at)}</p>
        <p className="mt-3">{report.description}</p>
        <p className="mt-2 text-sm text-ink-3">Reported by {report.reporter?.full_name ?? 'a resident'}</p>
      </div>

      {crew.length > 0 && (
        <section aria-labelledby="crew-h">
          <h3 id="crew-h" className="mb-1 text-base">On this job <span className="tnum font-normal text-ink-3">({crew.length})</span></h3>
          {!resolved && crew.length > 1 && <p className="mb-3 text-sm text-ink-2">The report is resolved when every worker has finished their part.</p>}
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
            {crew.map((a) => {
              const done = !!a.resolved_at
              return (
                <li key={a.assignment_id} className={cn('flex items-start gap-3 px-4 py-3', replacing === a.worker_id && 'bg-brand-50')}>
                  <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', done ? 'bg-st-resolved-bg text-st-resolved' : 'bg-st-progress-bg text-st-progress')} aria-hidden="true">
                    {done ? <CheckCircle2 className="size-4" /> : <Wrench className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{a.worker.full_name}</p>
                    <p className="text-sm text-ink-2">{done ? `Finished ${dateTime(a.resolved_at!)}` : `Added ${dateTime(a.assigned_at)}`}</p>
                    {done && a.action_taken && <p className="mt-1 text-sm">{a.action_taken}</p>}
                    {done && a.proof_photo_url && <img src={a.proof_photo_url} alt={`Proof photo from ${a.worker.full_name}`} className="mt-2 aspect-[16/9] w-full rounded-md object-cover" />}
                  </div>
                  {!resolved && !done && (removing === a.worker_id ? (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="text-sm text-ink-2">Take off this job?</p>
                      <div className="flex gap-1">
                        <button type="button" disabled={busy} onClick={() => void takeOff(a.worker_id)} className="rounded-md bg-danger px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60">{busy ? 'Removing…' : 'Take off'}</button>
                        <button type="button" disabled={busy} onClick={() => setRemoving(null)} className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-sunken">Keep</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => { setReplacing(replacing === a.worker_id ? null : a.worker_id); setPicked([]); setRemoving(null) }} aria-pressed={replacing === a.worker_id}
                        className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-sunken">
                        {replacing === a.worker_id ? 'Cancel' : 'Replace'}
                      </button>
                      {replacing !== a.worker_id && (
                        <button type="button" onClick={() => setRemoving(a.worker_id)} aria-label={`Take ${a.worker.full_name} off this job`}
                          className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-danger transition-colors hover:bg-danger-bg">Take off</button>
                      )}
                    </div>
                  ))}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {!resolved && (
        <section aria-labelledby="assign-h">
          <h3 id="assign-h" className="mb-1 text-base">{heading}</h3>
          <p className="mb-3 text-sm text-ink-2">
            {replacing ? `${out?.worker.full_name} will be taken off this job. ` : crew.length ? `${nameList(crew.map((a) => a.worker.full_name))} stay on the job. ` : ''}
            Only {city ?? 'this city'} workers are listed, same zone first, then fewest open jobs.{many && list.length > 1 && ' Tick as many as the job needs.'}
          </p>
          {workers.error ? <ErrorState message={workers.error} onRetry={workers.reload} />
            : !workers.data ? <div className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
            : list.length === 0 ? <p className="rounded-lg border border-line px-4 py-3 text-sm text-ink-2">{crew.length ? `Every ${city ?? 'city'} worker is already on this job.` : `No workers are registered in ${city ?? 'this city'} yet.`}</p>
            : <div role={many ? 'group' : 'radiogroup'} aria-labelledby="assign-h" className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                {list.map((w) => {
                  const on = picked.includes(w.user_id)
                  return (
                    <button key={w.user_id} type="button" role={many ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => toggle(w.user_id)}
                      className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken focus-visible:relative focus-visible:z-10', on && 'bg-brand-50 hover:bg-brand-50')}>
                      <span className={cn('grid size-5 shrink-0 place-items-center border', many ? 'rounded' : 'rounded-full', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong')} aria-hidden="true">
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{w.full_name}</span>
                        <span className="block text-sm text-ink-2">{w.area?.area_name ?? 'No zone'}{w.area_id === report.area_id && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Same zone</span>}</span>
                      </span>
                      <span className="tnum text-sm text-ink-2">{w.open} open</span>
                    </button>
                  )
                })}
              </div>}
          {error && <div className="mt-3"><ErrorState message={error} /></div>}
          <Button className="mt-4 w-full" disabled={!picked.length} loading={busy} onClick={assign}>{busy ? (replacing ? 'Replacing' : 'Adding') : replacing ? 'Replace worker' : `${crew.length ? 'Add to job' : 'Assign'}${picked.length > 1 ? ` (${picked.length} workers)` : picked.length ? ' worker' : ' worker'}`}</Button>
        </section>
      )}

      <section><h3 className="mb-3 text-base">Progress</h3><StatusTimeline report={report} /></section>

      <section aria-label="Delete report" className="border-t border-line pt-5">
        <DeleteReport reportId={report.report_id} what={`The photos, follow-ups${crew.length ? ', worker assignments' : ''} and notifications for it go too.`} onDeleted={onDeleted} />
      </section>
    </div>
  )
}
