import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, MapPin, Play } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { HazardMap } from '@/components/HazardMap'
import { PhotoGallery } from '@/components/PhotoGallery'
import { PhotoUploader } from '@/components/PhotoUploader'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { Button, ButtonLink, fieldClass } from '@/components/ui'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { placeholderPhoto } from '@/lib/placeholderPhoto'
import { cn } from '@/lib/cn'

export default function ReportWork() {
  const { id = '' } = useParams()
  const user = useSession((s) => s.user)!
  const { data: r, error, loading, reload } = useQuery(() => api.getReport(id), [id])
  const [action, setAction] = useState('')
  const [proof, setProof] = useState<string[]>([])
  const [busy, setBusy] = useState<'start' | 'resolve' | null>(null)
  const [fail, setFail] = useState<string | null>(null)

  const back = <Link to="/worker" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />My queue</Link>
  if (error) return <>{back}<ErrorState message={error} onRetry={reload} /></>
  if (loading && !r) return <>{back}<Skeleton className="h-8 w-64" /><Skeleton className="mt-6 h-80" /></>
  if (!r || r.assignment?.worker_id !== user.user_id) return <>{back}<EmptyState title="Report not found" body="It is not assigned to you, or the link is wrong." action={<ButtonLink to="/worker" variant="quiet">Back to my queue</ButtonLink>} /></>

  const a = r.assignment
  async function run(kind: 'start' | 'resolve', fn: () => Promise<void>) {
    setBusy(kind); setFail(null)
    try { await fn() } catch { setFail('That did not save. Check your connection and try again.') } finally { setBusy(null) }
  }

  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] md:text-[2rem]">{r.category.name}</h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-ink-2"><MapPin className="size-4" aria-hidden="true" />{r.area?.area_name} · reported {format(new Date(r.created_at), 'MMM d, h:mm a')} by {r.reporter.full_name}</p>
        </div>
        <StatusBadge status={r.status} className="text-sm" />
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-8">
          <PhotoGallery photos={r.photos} />
          <section><h2 className="mb-2 text-lg">What was reported</h2><p className="max-w-prose">{r.description}</p></section>

          {r.status === 'assigned' && (
            <section className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-lg">Ready to start?</h2>
              <p className="mt-1 text-ink-2">Mark the job as in progress when you arrive on site. The reporter sees the update.</p>
              <Button className="mt-4" loading={busy === 'start'} onClick={() => run('start', () => api.startWork(r.report_id))}><Play className="size-4" aria-hidden="true" />Start work</Button>
            </section>
          )}

          {r.status === 'in_progress' && (
            <form className="space-y-5 rounded-lg border border-line bg-surface p-5" onSubmit={(e) => { e.preventDefault(); run('resolve', () => api.resolveReport(r.report_id, action.trim(), proof[0])) }}>
              <h2 className="text-lg">Submit proof of resolution</h2>
              <div>
                <label htmlFor="action" className="mb-1.5 block text-sm font-medium">Action taken</label>
                <textarea autoComplete="off" id="action" rows={3} value={action} onChange={(e) => setAction(e.target.value)} maxLength={400} required
                  placeholder="e.g. Cleared the drain and hauled away the debris…" className={cn(fieldClass, 'py-2.5')} />
              </div>
              <div>
                <p className="mb-1.5 text-sm font-medium">Photo after the fix</p>
                <PhotoUploader value={proof} onChange={setProof} max={1} sample={() => placeholderPhoto(r.category_id, 7, 'proof')} />
              </div>
              <Button type="submit" disabled={action.trim().length < 5 || proof.length === 0} loading={busy === 'resolve'}>{busy === 'resolve' ? 'Submitting' : 'Mark as resolved'}</Button>
            </form>
          )}

          {fail && <ErrorState message={fail} />}

          {r.status === 'resolved' && a?.resolved_at && (
            <section className="rounded-lg border border-st-resolved/30 bg-st-resolved-bg/50 p-4">
              <h2 className="mb-1 text-lg">Resolved</h2>
              <p className="mb-3 text-sm text-ink-2">{format(new Date(a.resolved_at), 'MMM d, yyyy, h:mm a')}</p>
              {a.proof_photo_url && <img src={a.proof_photo_url} alt="Your proof photo" className="aspect-[3/2] w-full max-w-md rounded-md border border-line object-cover" />}
              {a.action_taken && <p className="mt-3 max-w-prose"><strong>Action taken: </strong>{a.action_taken}</p>}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-lg border border-line bg-surface p-5"><h2 className="mb-4 text-lg">Progress</h2><StatusTimeline report={r} /></section>
          <section><h2 className="mb-2 text-lg">Location</h2><HazardMap reports={[r]} selectedId={r.report_id} className="h-56" showAreas={false} />
            <a className="mt-2 inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline" target="_blank" rel="noreferrer"
              href={`https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=18/${r.latitude}/${r.longitude}`}>Open in OpenStreetMap</a>
          </section>
        </aside>
      </div>
    </>
  )
}
