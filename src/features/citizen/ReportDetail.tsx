import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, Layers, MapPin } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { HazardMap } from '@/components/HazardMap'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { ButtonLink } from '@/components/ui'
import { DeleteReport } from '@/components/DeleteReport'

export default function ReportDetail() {
  const { id = '' } = useParams()
  const { data: r, error, loading, reload } = useQuery(() => api.getReport(id), [id])
  const me = useSession((s) => s.user?.user_id)
  const [photo, setPhoto] = useState(0)
  const nav = useNavigate()

  const back = <Link to="/citizen/reports" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />My reports</Link>
  if (error) return <>{back}<ErrorState message={error} onRetry={reload} /></>
  if (loading && !r) return <>{back}<Skeleton className="h-8 w-64" /><Skeleton className="mt-6 h-80" /></>
  if (!r) return <>{back}<EmptyState title="Report not found" body="It may have been removed, or the link is wrong." action={<ButtonLink to="/citizen/reports" variant="quiet">Back to my reports</ButtonLink>} /></>

  const main = r.photos.filter((p) => p.entry_id === null)
  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] md:text-[2rem]">{r.category.name}</h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-ink-2"><MapPin className="size-4" aria-hidden="true" />{r.area?.area_name ?? 'Outside service area'} · reported {format(new Date(r.created_at), 'MMM d, yyyy')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {r.report_count > 1 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-ink-2">
              <Layers className="size-4" aria-hidden="true" />{r.report_count} reports
            </span>
          )}
          <StatusBadge status={r.status} className="text-sm" />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-8">
          <section aria-label="Photos">
            <img src={main[photo]?.image_url} alt={`Photo ${photo + 1} of ${main.length} for this report`} className="aspect-[3/2] w-full rounded-lg border border-line bg-sunken object-cover" />
            {main.length > 1 && (
              <div className="mt-2 flex gap-2">
                {main.map((p, i) => (
                  <button key={p.photo_id} onClick={() => setPhoto(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === photo}
                    className={`size-16 overflow-hidden rounded-md border-2 ${i === photo ? 'border-brand-600' : 'border-transparent opacity-75 hover:opacity-100'}`}>
                    <img src={p.image_url} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 text-lg">What was reported</h2>
            <p className="max-w-prose">{r.description}</p>
          </section>

          {r.entries.length > 0 && (
            <section aria-labelledby="thread">
              <h2 id="thread" className="mb-1 text-lg">Reported again nearby</h2>
              <p className="mb-3 text-sm text-ink-2">Reports within 50 meters of the same hazard are grouped here, so the crew sees one pin with the full picture.</p>
              <ol className="space-y-3">
                {r.entries.map((e) => (
                  <li key={e.entry_id} className="rounded-lg border border-line bg-surface p-4">
                    <p className="text-sm font-semibold">{e.user_id === me ? 'You' : 'A neighbor'} <span className="font-normal text-ink-3">· {format(new Date(e.created_at), 'MMM d, h:mm a')}</span></p>
                    <p className="mt-1 max-w-prose">{e.description}</p>
                    {e.photos.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {e.photos.map((p) => <img key={p.photo_id} src={p.image_url} alt="Photo added to this report" width={96} height={96} loading="lazy" decoding="async" className="size-24 rounded-md border border-line object-cover" />)}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {r.assignments.filter((w) => w.resolved_at && w.proof_photo_url).map((w) => (
            <section key={w.assignment_id} aria-labelledby={`proof-${w.assignment_id}`} className="rounded-lg border border-st-resolved/30 bg-st-resolved-bg/50 p-4">
              <h2 id={`proof-${w.assignment_id}`} className="mb-1 text-lg">{r.status === 'resolved' ? 'Resolved' : 'Finished'} by {w.worker.full_name}</h2>
              <p className="mb-3 text-sm text-ink-2">{format(new Date(w.resolved_at!), 'MMM d, yyyy, h:mm a')}</p>
              <img src={w.proof_photo_url!} alt={`Proof photo from ${w.worker.full_name} after the fix`} className="aspect-[3/2] w-full max-w-md rounded-md border border-line object-cover" />
              {w.action_taken && <p className="mt-3 max-w-prose"><strong>Action taken: </strong>{w.action_taken}</p>}
            </section>
          ))}
        </div>

        <aside className="space-y-6">
          <section className="rounded-lg border border-line bg-surface p-5">
            <h2 className="mb-4 text-lg">Progress</h2>
            <StatusTimeline report={r} />
          </section>
          {r.user_id === me && r.status === 'pending' && r.assignments.length === 0 && r.entries.every((e) => e.user_id === me) && (
            <section aria-label="Delete report">
              <DeleteReport reportId={r.report_id} what="Your photos and note go too." onDeleted={() => nav('/citizen/reports')} />
            </section>
          )}
          <section>
            <h2 className="mb-2 text-lg">Location</h2>
            <HazardMap reports={[r]} selectedId={r.report_id} className="h-56" showAreas={false} />
            <p className="tnum mt-1.5 text-xs text-ink-3">{r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}</p>
          </section>
        </aside>
      </div>
    </>
  )
}
