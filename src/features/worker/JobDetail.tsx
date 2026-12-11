import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { dateTime } from '@/lib/format'
import { Check, CheckCircle2, HandHelping, Info, Navigation, Play, X, type LucideIcon } from 'lucide-react'
import { api } from '@/api/hooks'
import type { ReportView } from '@/api'
import { PhotoGallery } from '@/components/PhotoGallery'
import { PhotoUploader } from '@/components/PhotoUploader'
import { StatusBadge } from '@/components/StatusBadge'
import { Button, fieldClass } from '@/components/ui'
import { cn } from '@/lib/cn'
import { jobMessage } from '@/lib/jobError'
import { formatMeters } from '@/lib/nearby'
import { placeholderPhoto } from '@/lib/placeholderPhoto'
import type { Standing } from './useWorkerReports'

export interface Draft { action: string; proof: string[] }

const STEPS = ['Accepted', 'Working', 'Done']
const STEP_AT: Record<ReportView['status'], number> = { pending: -1, assigned: 0, in_progress: 1, resolved: 2 }

function Steps({ status }: { status: ReportView['status'] }) {
  const at = STEP_AT[status]
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Job progress">
      {STEPS.map((label, i) => (
        <li key={label} aria-current={i === at ? 'step' : undefined} className={cn('text-xs font-semibold', i <= at ? 'text-brand-700' : 'text-ink-3')}>
          <span className="mb-1.5 block h-1 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
            <span className={cn('block h-full origin-left rounded-full bg-brand-600 transition-transform duration-300 ease-smooth', i <= at ? 'scale-x-100' : 'scale-x-0')} />
          </span>
          {label}{i < at && <span className="sr-only"> (complete)</span>}
        </li>
      ))}
    </ol>
  )
}

interface Step { label: string; busy: string; icon: LucideIcon; hint: string; done: string; run: () => Promise<void>; ready: boolean }

/** One report, from accepting it to submitting proof. The single button at the bottom is always the next step. */
export function JobDetail({ report: r, standing, meters, draft, onDraft, onClose }: {
  report: ReportView
  standing: Standing
  /** Distance from the worker, when their position is known. */
  meters: number | null
  draft: Draft
  onDraft: (d: Draft) => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  // Each new step starts at the top of the panel (the CSS makes it glide).
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => { body.current?.scrollTo({ top: 0 }) }, [r.status])

  const mine = standing === 'mine'
  // Their own part is done, though teammates may still be working.
  const myDone = mine && !!r.assignment?.resolved_at
  const finishing = mine && !myDone && r.status === 'in_progress'

  let step: Step | null = null
  if (standing === 'open') {
    step = {
      label: 'Accept this job', busy: 'Accepting', icon: HandHelping, hint: 'It moves to your jobs and the reporter is told a worker is coming.',
      done: 'Job accepted.', run: () => api.acceptReport(r.report_id), ready: true,
    }
  } else if (mine && r.status === 'assigned') {
    step = {
      label: 'Start work', busy: 'Starting', icon: Play, hint: 'Tap this when you arrive on site.',
      done: 'Work started.', run: () => api.startWork(r.report_id), ready: true,
    }
  } else if (finishing) {
    step = {
      label: 'Mark as resolved', busy: 'Submitting', icon: Check, hint: 'Write what you did and add one photo to finish.',
      done: 'Job resolved.', run: () => api.resolveReport(r.report_id, draft.action.trim(), draft.proof[0]), ready: draft.action.trim().length >= 5 && draft.proof.length > 0,
    }
  }

  async function go(e?: FormEvent) {
    e?.preventDefault()
    if (!step || busy || !step.ready) return
    const { run, done } = step
    setBusy(true); setFail(null)
    try {
      await run()
      setSaid(done)
      // The button becomes the next step in the same spot, so a double tap must not trigger that one too.
      await new Promise((ok) => setTimeout(ok, 400))
    } catch (err) {
      setFail(jobMessage(err))
    } finally { setBusy(false) }
  }

  const note = {
    mine: null, open: null,
    taken: r.status === 'resolved' ? 'This report has already been resolved.' : 'Another worker is already on this job.',
    far: 'This is too far from your area to accept yourself. The LGU admin can assign it to you.',
    'other-city': 'This report is in another city, so that city’s workers handle it.',
  }[standing]
  const Icon = step?.icon

  return (
    <>
      <header className="flex items-start gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <h2 ref={title} tabIndex={-1} className="text-xl outline-none">{r.category.name}</h2>
          <p className="mt-1 text-sm text-ink-2">
            {[r.area?.area_name ?? 'Outside service area', meters !== null && `${formatMeters(meters)} away`, formatDistanceToNow(new Date(r.created_at), { addSuffix: true })].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close job" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-md text-ink-2 transition-[background-color,scale] duration-150 ease-out-expo hover:bg-sunken active:scale-95">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div ref={body} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4">
        {mine ? <Steps status={myDone ? 'resolved' : r.status} /> : <StatusBadge status={r.status} />}

        {finishing && (
          <form id="proof-form" onSubmit={go} className="space-y-4 transition-[opacity,translate] duration-200 ease-smooth starting:translate-y-1.5 starting:opacity-0">
            <div>
              <label htmlFor="action" className="mb-1.5 block text-sm font-medium">What did you do?</label>
              <textarea autoComplete="off" id="action" rows={2} value={draft.action} onChange={(e) => onDraft({ ...draft, action: e.target.value })} maxLength={400} required
                placeholder="e.g. Cleared the drain and hauled away the debris…" className={cn(fieldClass, 'py-2.5')} />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Photo after the fix</p>
              <PhotoUploader value={draft.proof} onChange={(proof) => onDraft({ ...draft, proof })} max={1} sample={() => placeholderPhoto(r.category_id, 7, 'proof')} />
            </div>
          </form>
        )}

        {myDone && r.assignment?.resolved_at && (
          <section className="rounded-lg bg-st-resolved-bg/50 p-3 transition-[opacity,translate] duration-200 ease-smooth starting:translate-y-1.5 starting:opacity-0">
            <h3 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />{r.status === 'resolved' ? 'Resolved' : 'You finished your part'} {dateTime(r.assignment.resolved_at)}</h3>
            {r.status !== 'resolved' && <p className="mt-1.5 text-sm text-ink-2">Other workers are still on this job. It is resolved when they finish too.</p>}
            {r.assignment.action_taken && <p className="mt-1.5 text-sm">{r.assignment.action_taken}</p>}
            {r.assignment.proof_photo_url && <img src={r.assignment.proof_photo_url} alt="Your proof photo" className="mt-3 aspect-[3/2] w-full rounded-md object-cover" />}
          </section>
        )}

        <section>
          <h3 className="mb-1 font-sans text-sm font-semibold tracking-normal">What was reported</h3>
          <p className="text-ink-2">{r.description}</p>
          {r.report_count > 1 && <p className="mt-1 text-sm text-ink-2">{r.report_count} people reported this.</p>}
        </section>
        <PhotoGallery photos={r.photos} className="aspect-[16/9]" />
        {r.status !== 'resolved' && (
          <a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?route=%3B${r.latitude}%2C${r.longitude}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
            <Navigation className="size-4" aria-hidden="true" />Get directions<span className="sr-only"> (opens OpenStreetMap in a new tab)</span>
          </a>
        )}
      </div>

      <p role="status" className="sr-only">{said}</p>
      {(step || note || fail) && (
        <footer className="border-t border-line p-4">
          {fail && <p role="alert" className="mb-3 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{fail}</p>}
          {note && <p className="flex items-center gap-2 text-sm font-medium text-ink-2"><Info className="size-4 shrink-0" aria-hidden="true" />{note}</p>}
          {step && Icon && (
            <>
              <Button type={finishing ? 'submit' : 'button'} form={finishing ? 'proof-form' : undefined} onClick={finishing ? undefined : () => go()}
                loading={busy} disabled={!step.ready} aria-describedby="step-hint"
                className="h-12 w-full text-base transition-[background-color,scale] duration-150 ease-out-expo active:scale-[0.97]">
                {!busy && <Icon className="size-[18px]" aria-hidden="true" />}{busy ? step.busy : step.label}
              </Button>
              <p id="step-hint" className="mt-2 text-center text-sm text-ink-2">{step.hint}</p>
            </>
          )}
        </footer>
      )}
    </>
  )
}
