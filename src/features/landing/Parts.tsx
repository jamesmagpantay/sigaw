import { Check, MapPin } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'

/** The sound-ring motif: a shout spreading outward. Static; pass `pulse` to let the outer rings breathe. */
export function Rings({ className, pulse }: { className?: string; pulse?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      {[18, 38, 60, 84, 98].map((r, i) => (
        <circle key={r} cx="100" cy="100" r={r} strokeWidth="1.2" opacity={1 - i * 0.17} className={pulse ? 'ring-breathe' : undefined} style={pulse ? { animationDelay: `${i * 0.25}s` } : undefined} />
      ))}
    </svg>
  )
}

/** Team photos share one treatment: green duotone, plus the geotag stamp the app attaches to a report. */
export function Duotone({
  src, alt, stamp, className, eager, natural,
}: { src: string; alt: string; stamp?: { coords: string; area?: string }; className?: string; eager?: boolean; natural?: boolean }) {
  return (
    <figure className={cn('relative isolate overflow-hidden bg-brand-800', className)}>
      <img src={src} alt={alt} width="640" height="480" loading={eager ? 'eager' : 'lazy'} decoding="async" className={cn('size-full object-cover', !natural && 'grayscale contrast-125')} />
      {!natural && <span aria-hidden="true" className="absolute inset-0 bg-brand-100 mix-blend-multiply" />}
      {!natural && <span aria-hidden="true" className="absolute inset-0 bg-brand-800 opacity-45 mix-blend-screen" />}
      {stamp && (
        <figcaption className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded bg-ink/80 px-2 py-1 text-[11px] leading-tight text-white">
          <MapPin className="size-3 shrink-0 text-signal" aria-hidden="true" />
          <span className="tnum truncate">{stamp.coords}</span>
          {stamp.area && <span className="truncate text-white/70">{stamp.area}</span>}
        </figcaption>
      )}
    </figure>
  )
}

/** Sample proof photo: a cleared street drain (Panek, CC BY 3.0, via Wikimedia Commons). In the app this is the worker's own photo. */
export function ProofArt({ className }: { className?: string }) {
  return <img src="/landing/proof-after.jpg" alt="A street drain with a clear grate" width="960" height="720" loading="lazy" decoding="async" className={cn('object-cover', className)} />
}

export type PhoneView = 'idle' | 'report' | 'sent' | 'worker' | 'resolved'

export function Phone({
  view, status = 'pending', area = 'Old Sta. Mesa', coords = '14.5987° N, 121.0102° E', category = 'Clogged drainage',
  categories, onCategory, className,
}: {
  view: PhoneView; status?: ReportStatus; area?: string; coords?: string; category?: string
  categories?: string[]; onCategory?: (c: string) => void; className?: string
}) {
  return (
    <div className={cn('relative w-[16rem] shrink-0 rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-[0_30px_50px_-20px_rgb(0_0_0/0.55)]', className)}>
      <div className="relative h-[28rem] overflow-hidden rounded-[1.8rem] bg-ground text-ink">
        <div className="mx-auto mt-2 h-4 w-20 rounded-full bg-ink" aria-hidden="true" />
        <div key={view} className="px-4 pb-4 pt-3 motion-safe:animate-[fade-in_0.35s_ease-out]">
          {view === 'idle' && (
            <div className="grid h-[22rem] place-items-center text-center">
              <div>
                <MapPin className="mx-auto size-8 text-brand-600" aria-hidden="true" />
                <p className="mt-3 font-display text-lg font-semibold leading-tight">Drop a pin on the map to start a report</p>
              </div>
            </div>
          )}
          {view === 'report' && (
            <div>
              <p className="font-display text-base font-semibold">New report</p>
              <Duotone src="/hazards/drainage-1.jpg" alt="Clogged drain photo attached to the report" className="mt-2.5 aspect-[4/3] rounded-lg" stamp={{ coords }} />
              <p className="mt-3 text-xs font-medium text-ink-2">What is it?</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Hazard type">
                {(categories ?? [category]).map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={c === category} onClick={() => onCategory?.(c)}
                    className={cn('pointer-events-auto rounded-full border px-2.5 py-1 text-xs font-semibold', c === category ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong text-ink-2')}>
                    {c}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-ink-2">Routed to the crew for <b className="text-ink">{area}</b></p>
              <span className="mt-3 flex h-10 items-center justify-center rounded-md bg-signal text-sm font-semibold text-ink">Send report</span>
            </div>
          )}
          {view === 'sent' && (
            <div>
              <span className="grid size-10 place-items-center rounded-full bg-st-resolved-bg text-st-resolved"><Check className="size-5" aria-hidden="true" /></span>
              <p className="mt-3 font-display text-lg font-semibold leading-tight">Sent to the {area} crew</p>
              <p className="mt-1 text-xs text-ink-2">You will be notified when a worker is assigned and when it is fixed.</p>
              <div className="mt-4 rounded-lg border border-line bg-surface p-3">
                <p className="text-sm font-semibold">{category}</p>
                <p className="tnum mt-0.5 text-xs text-ink-3">{coords}</p>
                <StatusBadge status="pending" className="mt-2" />
              </div>
            </div>
          )}
          {view === 'worker' && (
            <div>
              <p className="font-display text-base font-semibold">Your queue</p>
              <div className="mt-2.5 rounded-lg border border-line bg-surface p-3">
                <Duotone src="/hazards/drainage-1.jpg" alt="" className="aspect-[16/9] rounded-md" />
                <p className="mt-2 text-sm font-semibold">{category}</p>
                <p className="text-xs text-ink-3">{area}</p>
                <StatusBadge status={status} className="mt-2" />
                <span className="mt-3 flex h-9 items-center justify-center rounded-md bg-brand-600 text-sm font-semibold text-white">
                  {status === 'in_progress' ? 'Upload proof' : 'Start work'}
                </span>
              </div>
              <div className="mt-2 rounded-lg border border-dashed border-line-strong p-3 text-xs text-ink-3">Next: Flooding, Aurora and Teresa</div>
            </div>
          )}
          {view === 'resolved' && (
            <div>
              <p className="text-xs font-semibold text-st-resolved">Your report is resolved</p>
              <p className="mt-1 font-display text-lg font-semibold leading-tight">{category} cleared</p>
              <ProofArt className="mt-3 aspect-[4/3] w-full rounded-lg" />
              <p className="mt-2 text-xs text-ink-2">The proof photo and time are on the record. Sample photo.</p>
              <StatusBadge status="resolved" className="mt-2" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export interface Row { id: string; cat: string; area: string; status: ReportStatus; when: string; fresh?: boolean }

export const BASE_ROWS: Row[] = [
  { id: 'a', cat: 'Road damage', area: 'Pureza and Magsaysay', status: 'in_progress', when: '3 days ago' },
  { id: 'b', cat: 'Overgrown grass', area: 'Old Sta. Mesa', status: 'assigned', when: '3 days ago' },
  { id: 'c', cat: 'Open manhole', area: 'Aurora and Teresa', status: 'pending', when: '4 days ago' },
  { id: 'd', cat: 'Flooding', area: 'PUP and V. Mapa', status: 'resolved', when: '6 days ago' },
]

/** The LGU admin's view of incoming reports, drawn from the same status vocabulary as the app. */
export function AdminPanel({ rows, className, title = 'Reports, City of Manila' }: { rows: Row[]; className?: string; title?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-[0_24px_44px_-18px_rgb(0_0_0/0.5)]', className)}>
      <div className="flex items-center justify-between border-b border-line bg-sunken px-3 py-2">
        <span className="text-xs font-semibold">{title}</span>
        <span className="flex items-center gap-1 text-[11px] text-ink-3"><span className="size-1.5 rounded-full bg-st-resolved" aria-hidden="true" />Live</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id + r.status} className={cn('flex items-center justify-between gap-2 px-3 py-2.5', r.fresh && 'bg-signal-50 motion-safe:animate-[row-in_0.6s_var(--ease-out-expo)]')}>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{r.cat}</span>
              <span className="block truncate text-xs text-ink-3">{r.area}, {r.when}</span>
            </span>
            <StatusBadge status={r.status} className="shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  )
}
