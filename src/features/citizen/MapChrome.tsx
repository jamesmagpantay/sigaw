import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, MapPin, Plus, Search } from 'lucide-react'
import type { ReportView } from '@/api'
import { AREAS } from '@/data/areas'
import { cn } from '@/lib/cn'
import { STATUS_META } from '@/lib/status'
import { hazardLook } from '@/lib/hazardZone'
import { patternUrl } from '@/lib/hazardPatterns'
import type { LatLng } from './reportContext'

const card = 'rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

type Hit = { kind: 'area'; id: string; label: string; sub: string; at: LatLng } | { kind: 'report'; id: string; label: string; sub: string; report: ReportView }

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Your latest report, inside the right side of the top bar. It slides in when the page opens, stays a few seconds
 * (hover or focus keeps it), then slides left and fades out while the bar closes up behind it.
 */
function RecentChip({ report }: { report: ReportView | undefined }) {
  const [phase, setPhase] = useState<'wait' | 'in' | 'out'>('wait')
  const [paused, setPaused] = useState(false)
  const shown = useRef(false)
  useEffect(() => {
    if (!report || shown.current) return
    shown.current = true
    const t = window.setTimeout(() => setPhase('in'), 150)
    return () => window.clearTimeout(t)
  }, [report])
  useEffect(() => {
    if (phase !== 'in' || paused) return
    const t = window.setTimeout(() => setPhase('out'), 8000)
    return () => window.clearTimeout(t)
  }, [phase, paused])
  if (!report) return null
  const visible = phase === 'in'
  const look = hazardLook(report.category_id)
  // The hazard's own color with a quiet line graphic for that hazard type behind the text.
  const chipStyle = {
    backgroundColor: look.color,
    backgroundImage: `linear-gradient(135deg, rgb(255 255 255 / .16), rgb(0 0 0 / .14) 70%), url(${patternUrl(look.slug, 'rgba(255,255,255,.28)')})`,
    backgroundSize: 'auto, 24px 24px',
  }
  const slide = !reduceMotion()
  return (
    <div className={cn('hidden shrink-0 overflow-hidden transition-[max-width,opacity,transform,margin] duration-700 ease-out motion-reduce:duration-300', visible ? 'md:block ml-1 max-w-[22rem] translate-x-0 opacity-100' : cn('md:block ml-0 max-w-0 opacity-0', slide && '-translate-x-6'))}
      inert={!visible} aria-hidden={!visible}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <Link to={`/citizen/reports/${report.report_id}`} style={chipStyle}
        className="flex w-[21rem] items-center gap-2.5 rounded-lg p-1.5 pr-3 text-white shadow-sm">
        <img src={report.photos[0]?.image_url} alt="" width={36} height={36} decoding="async" className="size-9 shrink-0 rounded-md bg-white/20 object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-medium uppercase leading-3 tracking-wide text-white/80">{report.status === 'resolved' ? 'Latest report' : 'Active report'}</span>
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold leading-5">{report.category.name}</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-1.5 text-[11px] font-semibold leading-5">
              <span className="size-1.5 rounded-full bg-white" aria-hidden="true" />{STATUS_META[report.status].label}
            </span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium">View<ArrowUpRight className="size-4" aria-hidden="true" /></span>
      </Link>
    </div>
  )
}

/** Top bar of the map home: logo, search, where the map is looking, and system status. */
export function TopBar({ reports, latest, center, onFocus, onSelect }: {
  reports: ReportView[]
  latest: ReportView | undefined
  center: LatLng | null
  onFocus: (p: LatLng, zoom?: number) => void
  onSelect: (r: ReportView) => void
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const here = center ? AREAS.find((a) => center.lat >= a.bounds[0] && center.lat <= a.bounds[2] && center.lng >= a.bounds[1] && center.lng <= a.bounds[3]) : null

  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase()
    if (t.length < 2) return []
    const areas: Hit[] = AREAS.filter((a) => `${a.area_name} ${a.city_muni} ${a.lgu_name}`.toLowerCase().includes(t)).slice(0, 4).map((a) => ({
      kind: 'area', id: a.area_id, label: a.area_name, sub: a.city_muni, at: { lat: (a.bounds[0] + a.bounds[2]) / 2, lng: (a.bounds[1] + a.bounds[3]) / 2 },
    }))
    const rs: Hit[] = reports.filter((r) => `${r.category.name} ${r.description}`.toLowerCase().includes(t)).slice(0, 4).map((r) => ({
      kind: 'report', id: r.report_id, label: r.category.name, sub: `${STATUS_META[r.status].label} · ${r.description.slice(0, 40)}`, report: r,
    }))
    return [...areas, ...rs]
  }, [q, reports])

  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])

  function pick(h: Hit | undefined) {
    if (!h) return
    if (h.kind === 'area') onFocus(h.at, 15.5); else onSelect(h.report)
    setOpen(false); setQ('')
  }

  return (
    <header className={cn(card, 'absolute left-3 right-3 top-3 z-20 flex items-center gap-3 px-3 py-2.5 md:left-4 md:right-4 md:px-4 md:py-3 lg:right-auto lg:w-fit lg:max-w-[calc(100%-2rem)]')}>
      <div ref={box} className="relative min-w-0 flex-1 md:w-72 md:flex-none xl:w-96">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input type="search" role="combobox" aria-expanded={open && hits.length > 0} aria-controls="map-search-list" aria-autocomplete="list" autoComplete="off"
          aria-label="Search areas and hazards" placeholder="Search…" value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0) }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            else if (e.key === 'Enter') { e.preventDefault(); pick(hits[active]) }
            else if (e.key === 'Escape') setOpen(false)
          }}
          className="h-10 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-sm placeholder:text-ink-3" />
        {open && q.trim().length >= 2 && (
          <ul id="map-search-list" role="listbox" className={cn(card, 'absolute left-0 right-0 top-[calc(100%+0.5rem)] max-h-72 overflow-y-auto p-1.5 transition-opacity duration-150 ease-smooth starting:opacity-0')}>
            {hits.length === 0 ? <li className="px-3 py-2 text-sm text-ink-3" role="presentation">No areas or hazards match “{q.trim()}”.</li> : hits.map((h, i) => (
              <li key={`${h.kind}-${h.id}`} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(h)}
                  className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm', i === active && 'bg-sunken')}>
                  <MapPin className={cn('size-4 shrink-0', h.kind === 'area' ? 'text-brand-600' : 'text-ink-3')} aria-hidden="true" />
                  <span className="min-w-0"><span className="block truncate font-medium">{h.label}</span><span className="block truncate text-xs text-ink-3">{h.sub}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="hidden shrink-0 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm md:flex" aria-live="polite">
        <MapPin className="size-3.5 text-brand-600" aria-hidden="true" />
        <span className="max-w-[16rem] truncate">{here ? `${here.area_name}, ${here.city_muni}` : 'Metro Manila'}</span>
      </p>
      <RecentChip report={latest} />
    </header>
  )
}

/** Bottom-right: the main action. */
export function ReportButton() {
  return (
    <Link to="/citizen/report/new" className="absolute bottom-3 right-3 z-10 inline-flex h-12 items-center gap-2 rounded-xl bg-signal px-5 text-sm font-bold text-ink ring-1 ring-inset ring-brand-800/25 shadow-pop hover:bg-signal-hover md:bottom-4 md:right-4">
      <Plus className="size-[18px]" aria-hidden="true" />Report a hazard
    </Link>
  )
}
