import { useState } from 'react'
import { format } from 'date-fns'
import { Check, CheckCircle2, MapPin, Wrench } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { PhotoGallery } from '@/components/PhotoGallery'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { Button } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { jobMessage } from '@/lib/jobError'
import { nameList } from '@/lib/crew'
import { cityOfArea, cityOfReport } from '@/lib/nearby'

export function AssignPanel({ report, onAssigned }: { report: ReportView; onAssigned: (message: string) => void }) {
  const workers = useQuery(() => api.listWorkers())
  const [picked, setPicked] = useState<string | null>(null)
  // The crew member being swapped out, when the admin chose Replace instead of adding someone.
  const [replacing, setReplacing] = useState<string | null>(null)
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

  async function assign() {
    const w = list.find((x) => x.user_id === picked)
    if (!w) return
    setBusy(true); setError(null)
    try {
      if (replacing) await api.assignWorker(report.report_id, w.user_id, replacing)
      else if (crew.length) await api.addWorker(report.report_id, w.user_id)
      else await api.assignWorker(report.report_id, w.user_id, null)
      onAssigned(replacing ? `${w.full_name} replaced ${out?.worker.full_name}. Both have been notified.` : crew.length ? `${w.full_name} added to the job. They have been notified.` : `Assigned to ${w.full_name}. They and the reporter have been notified.`)
    }
    catch (e) { setError(jobMessage(e)) }
    finally { setPicked(null); setReplacing(null); setBusy(false) }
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
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><MapPin className="size-4" aria-hidden="true" />{report.area?.area_name ?? 'Outside service area'} · {format(new Date(report.created_at), 'MMM d, h:mm a')}</p>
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
                    <p className="text-sm text-ink-2">{done ? `Finished ${format(new Date(a.resolved_at!), 'MMM d, h:mm a')}` : `Added ${format(new Date(a.assigned_at), 'MMM d, h:mm a')}`}</p>
                    {done && a.action_taken && <p className="mt-1 text-sm">{a.action_taken}</p>}
                    {done && a.proof_photo_url && <img src={a.proof_photo_url} alt={`Proof photo from ${a.worker.full_name}`} className="mt-2 aspect-[16/9] w-full rounded-md object-cover" />}
                  </div>
                  {!resolved && !done && (
                    <button type="button" onClick={() => { setReplacing(replacing === a.worker_id ? null : a.worker_id); setPicked(null) }} aria-pressed={replacing === a.worker_id}
                      className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-sunken">
                      {replacing === a.worker_id ? 'Cancel' : 'Replace'}
                    </button>
                  )}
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
            Only {city ?? 'this city'} workers are listed, same zone first, then fewest open jobs.
          </p>
          {workers.error ? <ErrorState message={workers.error} onRetry={workers.reload} />
            : !workers.data ? <div className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
            : list.length === 0 ? <p className="rounded-lg border border-line px-4 py-3 text-sm text-ink-2">{crew.length ? `Every ${city ?? 'city'} worker is already on this job.` : `No workers are registered in ${city ?? 'this city'} yet.`}</p>
            : <div role="radiogroup" aria-labelledby="assign-h" className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                {list.map((w) => {
                  const on = picked === w.user_id
                  return (
                    <button key={w.user_id} type="button" role="radio" aria-checked={on} onClick={() => setPicked(w.user_id)}
                      className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken focus-visible:relative focus-visible:z-10', on && 'bg-brand-50 hover:bg-brand-50')}>
                      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong')} aria-hidden="true">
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
          <Button className="mt-4 w-full" disabled={!picked} loading={busy} onClick={assign}>{busy ? (replacing ? 'Replacing' : 'Adding') : replacing ? 'Replace worker' : crew.length ? 'Add to job' : 'Assign worker'}</Button>
        </section>
      )}

      <section><h3 className="mb-3 text-base">Progress</h3><StatusTimeline report={report} /></section>
    </div>
  )
}
