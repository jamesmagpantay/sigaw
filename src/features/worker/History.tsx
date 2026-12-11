import { useState } from 'react'
import { format, formatDuration, intervalToDuration, isSameMonth } from 'date-fns'
import { ChevronDown, Map, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { fieldClass } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useSession } from '@/store/session'

type Done = ReportView & { assignment: NonNullable<ReportView['assignment']> & { resolved_at: string } }

const isDone = (r: ReportView, worker_id: string): r is Done => r.assignment?.worker_id === worker_id && !!r.assignment.resolved_at
const took = (a: string, b: string) => formatDuration(intervalToDuration({ start: new Date(a), end: new Date(b) }), { format: ['months', 'days', 'hours'], zero: false }) || 'under an hour'
const stamp = (iso: string) => format(new Date(iso), 'MMM d, yyyy, h:mm a')
const monthOf = (r: Done) => format(new Date(r.assignment.resolved_at), 'MMMM yyyy')

function Photo({ src, label }: { src?: string | null; label: string }) {
  return (
    <figure className="min-w-0">
      {src ? <img src={src} alt={`${label} the work`} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-md bg-sunken object-cover" />
        : <span className="grid aspect-[4/3] w-full place-items-center rounded-md bg-sunken text-sm text-ink-3">No photo</span>}
      <figcaption className="mt-1 text-sm font-medium text-ink-2">{label}</figcaption>
    </figure>
  )
}

/** One finished job. Opens in place to show the full record: what was done, both photos and the times. */
function JobRecord({ job }: { job: Done }) {
  const [open, setOpen] = useState(false)
  // Photos load the first time the record opens, then stay so closing it does not collapse an empty box.
  const [seen, setSeen] = useState(false)
  const a = job.assignment
  const id = `job-${job.report_id}`
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => { setOpen(!open); setSeen(true) }}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-sunken/60 active:bg-sunken">
        {a.proof_photo_url ? <img src={a.proof_photo_url} alt="" width={48} height={48} loading="lazy" decoding="async" className="size-12 shrink-0 rounded-md bg-sunken object-cover" />
          : <span className="size-12 shrink-0 rounded-md bg-sunken" />}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{job.category.name}</span>
          <span className="block text-sm text-ink-2">{job.area?.area_name ?? 'Outside service area'} · {format(new Date(a.resolved_at), 'MMM d, h:mm a')}</span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-ink-3 transition-transform duration-250 ease-smooth', open && 'rotate-180')} aria-hidden="true" />
      </button>
      <div id={id} inert={!open} className={cn('grid transition-[grid-template-rows,opacity] duration-250 ease-smooth', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
        <div className="overflow-hidden">
          {seen && (
            <div className="space-y-4 px-4 pb-4 pt-3">
              <div className="grid max-w-xl grid-cols-2 gap-3">
                <Photo src={job.photos[0]?.image_url} label="Before" />
                <Photo src={a.proof_photo_url} label="After" />
              </div>
              <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 [&_dt]:font-semibold [&_dd]:text-ink-2">
                <div><dt>What you did</dt><dd>{a.action_taken || 'No note was written.'}</dd></div>
                <div><dt>What was reported</dt><dd>{job.description}</dd></div>
                <div><dt>Job received</dt><dd>{stamp(a.assigned_at)}</dd></div>
                <div><dt>Finished</dt><dd>{stamp(a.resolved_at)} (took {took(a.assigned_at, a.resolved_at)})</dd></div>
              </dl>
              <Link to={`/worker/reports/${job.report_id}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
                <Map className="size-4" aria-hidden="true" />See on the map
              </Link>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

/** The worker's record of finished jobs, newest first, by month. */
export default function History() {
  const user = useSession((s) => s.user)!
  const [find, setFind] = useState('')
  const { data, error, reload } = useQuery(() => api.listReports({ worker_id: user.user_id }), [user.user_id])
  const done = (data ?? []).filter((r) => isDone(r, user.user_id))
    .sort((a, b) => Date.parse(b.assignment.resolved_at) - Date.parse(a.assignment.resolved_at))
  const thisMonth = done.filter((r) => isSameMonth(new Date(r.assignment.resolved_at), new Date())).length

  const words = find.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = done.filter((r) => {
    const text = [r.category.name, r.area?.area_name, r.description, r.assignment.action_taken, monthOf(r)].join(' ').toLowerCase()
    return words.every((w) => text.includes(w))
  })
  const months = [...new Set(shown.map(monthOf))]

  return (
    <div className="max-w-3xl">
      <PageHeader title="History" description="Every job you finished, with your notes, photos and dates." />
      {error && !data ? <ErrorState message={error} onRetry={reload} />
        : !data ? <ListSkeleton />
        : done.length === 0 ? <EmptyState title="No finished jobs yet" body="When you mark a job as resolved, its record is kept here." />
        : <>
            <p className="mb-4 text-ink-2"><strong className="tnum text-ink">{done.length}</strong> {done.length === 1 ? 'job' : 'jobs'} finished, <strong className="tnum text-ink">{thisMonth}</strong> this month.</p>
            <div className="relative mb-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search your finished jobs" placeholder="Search by hazard, area or month" autoComplete="off" className={cn(fieldClass, 'h-11 pl-9')} />
            </div>
            <p role="status" className="sr-only">{words.length ? `${shown.length} found` : ''}</p>
            {shown.length === 0 ? <EmptyState title="No jobs match" body="Try a hazard, an area or a month, like November." />
              : months.map((month) => {
                const jobs = shown.filter((r) => monthOf(r) === month)
                return (
                  <section key={month} aria-label={month} className="mb-8">
                    <h2 className="mb-3 text-lg">{month} <span className="tnum text-ink-3">({jobs.length})</span></h2>
                    <ul className="scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface">
                      {jobs.map((r) => <JobRecord key={r.report_id} job={r} />)}
                    </ul>
                  </section>
                )
              })}
          </>}
    </div>
  )
}
