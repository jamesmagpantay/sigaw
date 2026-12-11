import { useState } from 'react'
import { format } from 'date-fns'
import { Check, MapPin } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { PhotoGallery } from '@/components/PhotoGallery'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { Button } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { jobMessage } from '@/lib/jobError'
import { cityOfArea, cityOfReport } from '@/lib/nearby'

export function AssignPanel({ report, onAssigned }: { report: ReportView; onAssigned: (workerName: string) => void }) {
  const workers = useQuery(() => api.listWorkers())
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const resolved = report.status === 'resolved'
  const current = report.assignment?.worker_id
  const city = cityOfReport(report)

  // Every city has its own workers, so only this city's are offered.
  const list = (workers.data ?? []).filter((w) => cityOfArea(w.area_id) === city).sort((a, b) =>
    Number(b.area_id === report.area_id) - Number(a.area_id === report.area_id) || a.open - b.open)

  async function assign() {
    const w = list.find((x) => x.user_id === picked)
    if (!w) return
    setBusy(true); setError(null)
    try { await api.assignWorker(report.report_id, w.user_id, current ?? null); onAssigned(w.full_name) }
    catch (e) { setError(jobMessage(e)) }
    finally { setPicked(null); setBusy(false) }
  }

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

      {resolved ? (
        <section className="rounded-lg bg-st-resolved-bg/60 p-4">
          <p className="font-semibold">Resolved by {report.assignment?.worker.full_name}</p>
          {report.assignment?.action_taken && <p className="mt-1 text-sm">{report.assignment.action_taken}</p>}
          {report.assignment?.proof_photo_url && <img src={report.assignment.proof_photo_url} alt="Proof photo" className="mt-3 aspect-[16/9] w-full rounded-md object-cover" />}
        </section>
      ) : (
        <section aria-labelledby="assign-h">
          <h3 id="assign-h" className="mb-1 text-base">{current ? 'Reassign worker' : 'Assign a worker'}</h3>
          <p className="mb-3 text-sm text-ink-2">{current ? `${report.assignment?.worker.full_name} will be taken off this job. ` : ''}Only {city ?? 'this city'} workers are listed, same zone first, then fewest open jobs.</p>
          {workers.error ? <ErrorState message={workers.error} onRetry={workers.reload} />
            : !workers.data ? <div className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
            : list.length === 0 ? <p className="rounded-lg border border-line px-4 py-3 text-sm text-ink-2">No workers are registered in {city ?? 'this city'} yet.</p>
            : <div role="radiogroup" aria-labelledby="assign-h" className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                {list.map((w) => {
                  const on = picked === w.user_id
                  const here = current === w.user_id
                  return (
                    <button key={w.user_id} type="button" role="radio" aria-checked={on} disabled={here} onClick={() => setPicked(w.user_id)}
                      className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken focus-visible:relative focus-visible:z-10 disabled:opacity-60', on && 'bg-brand-50 hover:bg-brand-50')}>
                      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong')} aria-hidden="true">
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{w.full_name}{here && <span className="ml-2 text-xs font-normal text-ink-3">current</span>}</span>
                        <span className="block text-sm text-ink-2">{w.area?.area_name ?? 'No zone'}{w.area_id === report.area_id && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Same zone</span>}</span>
                      </span>
                      <span className="tnum text-sm text-ink-2">{w.open} open</span>
                    </button>
                  )
                })}
              </div>}
          {error && <div className="mt-3"><ErrorState message={error} /></div>}
          <Button className="mt-4 w-full" disabled={!picked} loading={busy} onClick={assign}>{busy ? 'Assigning' : current ? 'Reassign' : 'Assign worker'}</Button>
        </section>
      )}

      <section><h3 className="mb-3 text-base">Progress</h3><StatusTimeline report={report} /></section>
    </div>
  )
}
