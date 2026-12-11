import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import { MapPin } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'

/** The sound-ring motif: a shout spreading outward. Static; `pulse` lets the rings breathe, `burst` ('wait' then 'go') sends them outward once. */
export function Rings({ className, pulse, burst }: { className?: string; pulse?: boolean; burst?: 'wait' | 'go' }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      {[18, 38, 60, 84, 98].map((r, i) => (
        <circle key={r} cx="100" cy="100" r={r} strokeWidth="1.2" opacity={1 - i * 0.17}
          className={burst === 'go' ? 'ring-burst' : burst === 'wait' ? 'opacity-0' : pulse ? 'ring-breathe' : undefined}
          style={burst === 'go' ? ({ '--o': 1 - i * 0.17, animationDelay: `${i * 0.16}s` } as React.CSSProperties) : pulse ? { animationDelay: `${i * 0.25}s` } : undefined} />
      ))}
    </svg>
  )
}

/**
 * Decorative muted loop that sits over a still. It loads only when near the screen, plays only while visible,
 * fades in once frames are actually moving, and is skipped entirely under reduced motion or Save-Data.
 */
export function LoopVideo({ sources, className }: { sources: { src: string; type: string }[]; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    setEnabled(!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !saveData)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) void el.play().catch(() => {})
      else el.pause()
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [enabled])

  if (!enabled) return null
  return (
    <video
      ref={ref}
      muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture
      onPlaying={() => setPlaying(true)}
      className={cn('transition-opacity duration-700', playing ? 'opacity-100' : 'opacity-0', className)}
    >
      {sources.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
    </video>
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

export type PhoneView = 'idle' | 'report'

export function Phone({
  view, area = 'Old Sta. Mesa', coords = '14.5987° N, 121.0102° E', category = 'Clogged drainage',
  className, photo = '/landing/hazard-garbage.jpg', photoAlt = 'Garbage piled along a roadside rail, attached to the report',
}: {
  photo?: string; photoAlt?: string
  view: PhoneView; area?: string; coords?: string; category?: string
  className?: string
}) {
  return (
    <div className={cn('relative w-[18rem] shrink-0 rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-[0_30px_50px_-20px_rgb(0_0_0/0.55)]', className)}>
      <div className="relative h-[33rem] overflow-hidden rounded-[1.8rem] bg-ground text-ink">
        <div className="mx-auto mt-2 h-4 w-20 rounded-full bg-ink" aria-hidden="true" />
        <div key={view} className="px-4 pb-4 pt-3 motion-safe:animate-[fade-in_0.35s_ease-out]">
          {view === 'idle' && (
            <div className="grid h-[27rem] place-items-center text-center">
              <div>
                <MapPin className="mx-auto size-8 text-brand-600" aria-hidden="true" />
                <p className="mt-3 font-display text-lg font-semibold leading-tight">Drop a pin on the map to start a report</p>
              </div>
            </div>
          )}
          {view === 'report' && (
            <div>
              <Duotone key={photo} natural src={photo} alt={`${photoAlt}, attached to the report`} className="aspect-[1/1] rounded-lg" stamp={{ coords }} />
              <p className="mt-3 font-display text-xl font-semibold leading-tight">{category}</p>
              <p className="mt-0.5 text-sm text-ink-2">{area}</p>
              <span className="mt-4 flex h-11 items-center justify-center rounded-md bg-signal text-sm font-semibold text-ink">Send report</span>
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
      <div className="flex items-center justify-between gap-3 border-b border-line bg-sunken px-4 py-3">
        <span className="text-sm font-semibold">{title}</span>
        <span className="flex items-center gap-1.5 text-xs text-ink-3"><span className="size-1.5 rounded-full bg-st-resolved" aria-hidden="true" />Live</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id + r.status} className={cn('flex items-start justify-between gap-3 px-4 py-3.5', r.fresh && 'bg-signal-50 motion-safe:animate-[row-in_0.6s_var(--ease-out-expo)]')}>
            <span className="min-w-0 space-y-1">
              <span className="block text-sm font-semibold leading-snug">{r.cat}</span>
              <span className="block text-xs leading-snug text-ink-2">{r.area}</span>
              <span className="block text-xs leading-snug text-ink-3">{r.when}</span>
            </span>
            <StatusBadge status={r.status} className="shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  )
}
