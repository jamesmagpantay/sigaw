import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, Layers, MapPin } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { HazardMap } from '@/components/HazardMap'
import { effectiveTier, needsReview } from '@/lib/triage'
import { patternFor, PATTERN_LABEL } from '@/lib/impact'
import { StatusBadge } from '@/components/StatusBadge'
import { StatusTimeline } from '@/components/StatusTimeline'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { Button, ButtonLink } from '@/components/ui'

export default function ReportDetail() {
  const { id = '' } = useParams()
  const { data: r, error, loading, reload } = useQuery(() => api.getReport(id), [id])
  const me = useSession((s) => s.user?.user_id)
  const [photo, setPhoto] = useState(0)
  const [rerunning, setRerunning] = useState(false)
  const [rerunError, setRerunError] = useState<string | null>(null)

  const back = <Link to="/citizen/reports" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />My reports</Link>
  if (error) return <>{back}<ErrorState message={error} onRetry={reload} /></>
  if (loading && !r) return <>{back}<Skeleton className="h-8 w-64" /><Skeleton className="mt-6 h-80" /></>
  if (!r) return <>{back}<EmptyState title="Report not found" body="It may have been removed, or the link is wrong." action={<ButtonLink to="/citizen/reports" variant="quiet">Back to my reports</ButtonLink>} /></>

  const a = r.assignment
  const fellBack = (r.ai_model ?? '').startsWith('Rule-based fallback')
  async function rerun() {
    setRerunning(true); setRerunError(null)
    try {
      await api.retriageReport(r!.report_id) // returns at once; the server finishes in the background
      // Check every few seconds (up to about a minute) until the result is no longer the fallback.
      for (let i = 0; i < 12; i++) {
        await new Promise((done) => setTimeout(done, 5000))
        const fresh = await api.getReport(r!.report_id)
        if (fresh && !(fresh.ai_model ?? '').startsWith('Rule-based fallback')) break
      }
      reload()
    } catch (e) { setRerunError(e instanceof Error ? e.message : 'The AI check could not run.') } finally { setRerunning(false) }
  }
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

          {r.ai_summary && (
            <section aria-labelledby="ai" className={needsReview(r) ? 'rounded-lg border border-st-pending/40 bg-st-pending-bg/60 p-4' : 'rounded-lg border border-line bg-surface p-4'}>
              <h2 id="ai" className="mb-1 text-lg">AI assessment</h2>
              <p className="max-w-prose">{r.ai_summary}</p>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div><dt className="inline text-ink-3">Type: </dt><dd className="inline font-medium">{{ land: 'Land', water: 'Water', critical: 'Critical' }[r.hazard_domain]}</dd></div>
                <div><dt className="inline text-ink-3">Severity: </dt><dd className="inline font-medium">Tier {effectiveTier(r)} of 3</dd></div>
                <div><dt className="inline text-ink-3">Affected area: </dt><dd className="inline font-medium">about {Math.max(r.impact_radius_m, r.ai_radius_m ?? 0)} m</dd></div>
              </dl>
              <p className="mt-3 text-sm text-ink-2"><strong className="text-ink">Simulated impact: </strong>{PATTERN_LABEL[patternFor(r.category.name)]}.</p>
              {needsReview(r) && <p role="note" className="mt-3 text-sm font-semibold">Needs review: the photo and description may not match, so the LGU will check this report by hand.</p>}
              {fellBack && (
                <div className="mt-3">
                  <Button variant="quiet" loading={rerunning} onClick={rerun}>Run the AI check again</Button>
                  {rerunError && <p role="alert" className="mt-1 text-sm text-danger">{rerunError}</p>}
                </div>
              )}
              <p className="mt-3 text-xs text-ink-3">Suggested by {r.ai_model ?? 'an AI model'}. It only helps the LGU sort reports; a person makes the decision.</p>
            </section>
          )}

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

          {a?.resolved_at && a.proof_photo_url && (
            <section aria-labelledby="proof" className="rounded-lg border border-st-resolved/30 bg-st-resolved-bg/50 p-4">
              <h2 id="proof" className="mb-1 text-lg">Resolved by {a.worker.full_name}</h2>
              <p className="mb-3 text-sm text-ink-2">{format(new Date(a.resolved_at), 'MMM d, yyyy, h:mm a')}</p>
              <img src={a.proof_photo_url} alt="Proof photo from the worker after the fix" className="aspect-[3/2] w-full max-w-md rounded-md border border-line object-cover" />
              {a.action_taken && <p className="mt-3 max-w-prose"><strong>Action taken: </strong>{a.action_taken}</p>}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-lg border border-line bg-surface p-5">
            <h2 className="mb-4 text-lg">Progress</h2>
            <StatusTimeline report={r} />
          </section>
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
