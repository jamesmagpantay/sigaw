import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ArrowRight, Box, Check, ChevronUp, Clock, LocateFixed, RefreshCw, type LucideIcon } from 'lucide-react'
import { STA_MESA_CENTER, BEARING_3D, PITCH_3D } from '@/lib/mapConfig'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import { createMap, emphasizeZone, flyToUser, setDraftImpact, setupLayers } from '@/components/mapKit'
import { hazardArt } from '@/components/hazardArt'
import { HAZARD_LOOKS, shade, tint } from '@/lib/hazardZone'
import { useRecenter } from '@/lib/useRecenter'
import { useReportLayer } from '@/lib/useReportLayer'
import { useViewportReports } from '@/lib/useViewportReports'
import type { ReportView } from '@/api'

/**
 * 3D hazard map for citizens and workers (MapLibre GL JS, OpenFreeMap tiles). Limited to Metro Manila.
 * Opens on `home` when given, otherwise the user's location when permitted, otherwise Sta. Mesa.
 * Loads only the reports in view, unless `only` says exactly which to show.
 */
export interface LatLng { lat: number; lng: number }

/**
 * The report pin, fixed at the middle of the map. The map moves under it, so the tip is exactly where the hazard goes.
 * While the map is being dragged the pin lifts, and it drops back with a small bounce when the map settles.
 */
function CenterPin({ lifted, lift, hazard }: { lifted: boolean; lift: number; hazard: string | null }) {
  const id = useId()
  // Before a hazard is picked the pin is white, like the neutral pins elsewhere; picking one colors it.
  const color = hazard ?? '#ffffff'
  const accent = hazard ?? '#64748b'
  const dark = hazard ? shade(color, 0.38) : '#c3ccd8'
  const rim = hazard ? '#fff' : '#cfd6df'
  // Colors change with the picked hazard, so every part eases to its new color together.
  const fade = 'transition-[background-color,border-color,fill] duration-300 ease-smooth motion-reduce:transition-none'
  return (
    <div className="pointer-events-none absolute left-1/2 z-10" style={{ top: `calc(50% - ${lift / 2}px)` }} aria-hidden="true">
      {/* The footprint: a raised disc under the tip, with a darker edge so it reads as a solid plate. */}
      <div className={cn('absolute left-0 top-0 h-14 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] transition-transform duration-200 motion-reduce:transition-none', fade, lifted ? 'scale-110' : 'scale-100')} style={{ borderColor: `${accent}b3`, backgroundColor: `${accent}33` }} />
      <div className={cn('absolute left-0 top-0 h-7 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full motion-safe:animate-pulse', fade)} style={{ backgroundColor: `${accent}2e` }} />
      <div className={cn('absolute left-0 top-[5px] h-3 w-8 -translate-x-1/2 -translate-y-1/2 rounded-[50%]', fade)} style={{ backgroundColor: dark, opacity: lifted ? 0.5 : 1 }} />
      <div className={cn('absolute left-0 top-0 h-3 w-8 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-white/70', fade)} style={{ backgroundColor: color, opacity: lifted ? 0.6 : 1 }} />
      <div className="absolute left-0 top-0 h-2 w-5 -translate-x-1/2 translate-y-2 rounded-[50%] bg-black/30 blur-[2px] transition-opacity" style={{ opacity: lifted ? 0.2 : 0.55 }} />
      <svg width="60" height="72" viewBox="0 0 60 72" className={cn('absolute -left-[30px] -top-[70px] overflow-visible transition-transform duration-200 ease-out motion-reduce:transition-none', lifted ? '-translate-y-3' : 'translate-y-0')} style={{ filter: 'drop-shadow(0 7px 5px rgb(0 0 0 / .3))' }}>
        <defs>
          {/* Lit from the upper left: light face, true color in the middle, a darker side to the right. */}
          <linearGradient id={`${id}-body`} x1="0.1" y1="0.1" x2="0.95" y2="0.8">
            <stop offset="0" stopColor={hazard ? tint(color, 0.38) : '#ffffff'} className="transition-[stop-color] duration-300" />
            <stop offset="0.45" stopColor={color} className="transition-[stop-color] duration-300" />
            <stop offset="1" stopColor={dark} className="transition-[stop-color] duration-300" />
          </linearGradient>
        </defs>
        {/* The pin's thickness: a darker copy shifted a few pixels, drawn first. */}
        <path d="M30 70C14 50 6 40 6 27a24 24 0 0 1 48 0c0 13-8 23-24 43Z" transform="translate(3 4)" fill={hazard ? shade(color, 0.55) : '#aab4c2'} />
        <path d="M30 70C14 50 6 40 6 27a24 24 0 0 1 48 0c0 13-8 23-24 43Z" fill={`url(#${id}-body)`} stroke={rim} strokeWidth="3" strokeLinejoin="round" />
        <path d="M13 20a19 19 0 0 1 14-11" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="30" cy="27" r="8.5" fill={hazard ? '#fff' : '#e8edf3'} />
        <circle cx="30" cy="27" r="4" fill={accent} className="transition-[fill] duration-300" />
      </svg>
    </div>
  )
}

/** The same icons the pins carry. */
const PIN_ICONS: Record<ReportView['status'], LucideIcon> = { pending: Clock, assigned: ArrowRight, in_progress: RefreshCw, resolved: Check }

/** Small round-cornered card used for the legend and the 3D switch. */
const card = 'rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/** A hazard illustration for the legend. The markup is our own constant art. */
const Art = ({ slug, color, className }: { slug: string; color: string; className?: string }) => (
  <svg viewBox="0 0 48 48" className={cn('shrink-0', className)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: hazardArt(slug, color) }} />
)

function RecenterButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-busy={busy} aria-label="Go to my location" title="Go to my location"
      className="grid w-11 shrink-0 place-items-center self-stretch rounded-r-lg border-l border-line text-ink-2 transition-[background-color,color] duration-150 ease-out-expo hover:bg-sunken hover:text-brand-700 active:bg-sunken">
      <LocateFixed className={cn('size-[18px]', busy && 'motion-safe:animate-pulse text-brand-600')} aria-hidden="true" />
    </button>
  )
}

export function AwarenessMap({ pinned, only, home, recenterArea, viewerId, padding, selectedId, highlightId, onSelect, picking, draft, onPin, onView, focus, overlay, className }: {
  /** Always shown on the map (for example the citizen's own reports), in addition to whatever is in view. */
  pinned?: ReportView[]
  /** Show exactly these reports instead of loading whatever is in view. Keep the array stable between renders. */
  only?: ReportView[]
  /** Open on this area and outline it more strongly. */
  home?: { areaId: string; center: LatLng }
  /** Shows a button beside the 3D switch that goes to the user's location, or to this area when that is unavailable. */
  recenterArea?: string | null
  /** Draw this citizen's reports as pins and other people's as illustrated symbols, and explain both in the legend. */
  viewerId?: string
  /** Map edges covered by a panel, so centered points land in the visible part. */
  padding?: maplibregl.PaddingOptions
  selectedId?: string | null
  highlightId?: string | null
  onSelect?: (report: ReportView | null) => void
  /** Pin-placement mode: a pin stays fixed at the middle of the map and onPin gets the map center whenever it settles. Clicks move the map there. */
  picking?: boolean
  /** The hazard picked in the report form: the pin and the area under it take its color, live. */
  draft?: { name: string; color: string } | null
  onPin?: (p: LatLng) => void
  /** Called with the map center whenever the map settles. */
  onView?: (center: LatLng) => void
  /** Fly to this point whenever the object changes. */
  focus?: (LatLng & { key: number; zoom?: number }) | null
  /** Floating content placed over the map (e.g. the selected-report card). */
  overlay?: ReactNode
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(true)
  const [lifted, setLifted] = useState(false)
  const [legendOpen, setLegendOpen] = useState(true)
  const [pad, setPad] = useState(0) // bottom space taken by the report sheet on narrow screens, so the pin stays in view
  const latest = useRef({ onSelect, picking, onPin, onView })
  useEffect(() => { latest.current = { onSelect, picking, onPin, onView } })

  useEffect(() => {
    if (!box.current) return
    const m = createMap(box.current, home ? [home.center.lng, home.center.lat] : STA_MESA_CENTER, home ? 14.8 : 15.5)
    if (padding) m.setPadding(padding)
    m.on('click', (e) => {
      const { picking: pick, onSelect: select } = latest.current
      if (pick) m.easeTo({ center: e.lngLat, duration: 450 })
      else select?.(null)
    })
    m.on('movestart', () => { if (latest.current.picking) setLifted(true) })
    m.on('moveend', () => {
      setLifted(false)
      const c = m.getCenter()
      const at = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }
      const { picking: pick, onPin: place, onView: view } = latest.current
      view?.(at)
      if (pick) place?.(at)
    })
    m.on('error', () => { if (!m.isStyleLoaded()) setFailed(true) })
    m.on('load', () => { setupLayers(m, { zones: true }); setMap(m); if (home) emphasizeZone(m, home.areaId); else flyToUser(m, 15.5) })
    return () => {
      m.remove()
      setMap(null)
    }
    // The map is created once; home and padding only matter for where it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const inView = useViewportReports(map, !only, undefined, undefined)
  const reports = useMemo(() => {
    if (only) return only
    const byId = new Map<string, ReportView>()
    for (const r of [...inView, ...(pinned ?? [])]) byId.set(r.report_id, r)
    return [...byId.values()]
  }, [inView, pinned, only])

  useReportLayer(map, reports, { selectedId, highlightId, picking, viewerId, onSelect: (r) => onSelect?.(r) })

  // Fly to the selected report once per selection. A report opened from a link may load after the map does.
  const flownTo = useRef<string | null>(null)
  useEffect(() => {
    if (!selectedId) { flownTo.current = null; return }
    const r = reports.find((x) => x.report_id === selectedId)
    if (!map || !r || flownTo.current === selectedId) return
    flownTo.current = selectedId
    map.flyTo({ center: [r.longitude, r.latitude], zoom: Math.max(map.getZoom(), 16), duration: 700, ...(padding && { padding }) })
  }, [map, selectedId, reports, padding])

  // While filing a report the pin sits at the map center, so report where the center is as soon as that mode starts.
  // On narrow screens the form covers the lower part of the map, so the center moves up into the visible part.
  useEffect(() => {
    if (!map || !picking) return
    const bottom = window.innerWidth < 1024 ? Math.round(map.getContainer().clientHeight * 0.34) : 0
    map.setPadding({ top: 0, left: 0, right: 0, bottom })
    setPad(bottom)
    const c = map.getCenter()
    latest.current.onPin?.({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) })
    return () => { map.setPadding({ top: 0, left: 0, right: 0, bottom: 0 }); setPad(0) }
  }, [map, picking])

  // The area a new report would cover, shown at the pin in the picked hazard's color. It follows the map while dragging.
  const draftName = draft?.name
  const draftColor = draft?.color
  useEffect(() => {
    if (!map) return
    if (!picking || !draftName || !draftColor) { setDraftImpact(map, null, false); return }
    const at = () => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng, name: draftName, color: draftColor } }
    let raf = 0
    const follow = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setDraftImpact(map, at(), false)) }
    const settle = () => setDraftImpact(map, at(), true)
    settle()
    map.on('move', follow)
    map.on('moveend', settle)
    return () => { cancelAnimationFrame(raf); map.off('move', follow); map.off('moveend', settle); setDraftImpact(map, null, false) }
  }, [map, picking, draftName, draftColor])

  // Fly to a requested point (e.g. after "Use my location" or a search result).
  useEffect(() => {
    if (map && focus) map.flyTo({ center: [focus.lng, focus.lat], zoom: focus.zoom ?? Math.max(map.getZoom(), 17), duration: 700 })
  }, [map, focus])

  const { recenter, busy: locating, note } = useRecenter(map, recenterArea)
  const canRecenter = recenterArea !== undefined

  function toggleTilt() {
    const next = !tilted
    setTilted(next)
    map?.easeTo({ pitch: next ? PITCH_3D : 0, bearing: next ? BEARING_3D : 0, duration: 600 })
  }

  return (
    <div className={cn('relative overflow-hidden rounded-lg border border-line bg-sunken', className)}>
      {/* maplibre-gl.css sets the map container to position:relative, which beats Tailwind's layered `absolute`.
          So the positioned wrapper is separate and the container just fills it. */}
      <div className="absolute inset-0">
        <div ref={box} role="region" aria-label="3D map of reported hazards" className="size-full" />
      </div>

      {picking && <CenterPin lifted={lifted} lift={pad} hazard={draft?.color ?? null} />}

      {/* Bottom-left: status legend and the 3D switch (hidden while placing a report pin). */}
      {!picking && (
        <div className="absolute bottom-4 left-4 z-10 hidden w-60 flex-col gap-3 lg:flex">
          <div className={cn(card, 'p-3.5 text-xs')}>
            <button type="button" onClick={() => setLegendOpen((o) => !o)} aria-expanded={legendOpen} className="flex w-full items-center justify-between text-sm font-semibold">
              {viewerId ? 'Map legend' : 'Report status'}<ChevronUp className={cn('size-4 text-ink-3 transition-transform duration-250 ease-smooth', !legendOpen && 'rotate-180')} aria-hidden="true" />
            </button>
            <div inert={!legendOpen} className={cn('grid transition-[grid-template-rows,opacity] duration-250 ease-smooth', legendOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
              {/* On short screens the citizen legend scrolls, so it stays clear of the menu above it. */}
              <div className={viewerId ? 'max-h-[calc(100dvh-31rem)] min-h-0 overflow-y-auto' : 'overflow-hidden'}>
                {viewerId && (
                  <ul className="mt-2 space-y-1 border-b border-line pb-2" aria-label="Whose report">
                    <li className="flex items-center gap-2 font-medium">
                      <svg viewBox="0 0 24 28" className="h-6 w-7 shrink-0" aria-hidden="true"><path d="M12 27C5 18.5 2 14.5 2 10.5a10 10 0 0 1 20 0C22 14.5 19 18.5 12 27Z" fill="var(--color-brand-600)" /><circle cx="12" cy="10.5" r="4" fill="#fff" /></svg>
                      Pins are your reports
                    </li>
                    <li className="flex items-center gap-2 font-medium"><Art slug="tree" color="#65a30d" className="h-6 w-7" />Pictures are from others</li>
                  </ul>
                )}
                <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {STATUS_ORDER.map((s) => {
                    const Icon = PIN_ICONS[s]
                    return <li key={s} className="flex items-center gap-2 text-ink-2"><Icon className="size-3.5 shrink-0 text-ink" strokeWidth={2} aria-hidden="true" />{STATUS_META[s].label}</li>
                  })}
                </ul>
                <ul className={cn('mt-2.5 grid grid-cols-2 gap-x-3 border-t border-line pt-2.5', viewerId ? 'gap-y-1' : 'gap-y-1.5')} aria-label="Hazard types">
                  {HAZARD_LOOKS.map((l) => (
                    <li key={l.slug} className="flex items-center gap-2 text-ink-2">
                      {viewerId ? <Art slug={l.slug} color={l.color} className="size-6" /> : <span className="size-2.5 shrink-0 rounded-full" style={{ background: l.color }} aria-hidden="true" />}{l.label}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <div className={cn(card, 'flex')}>
            <button type="button" role="switch" aria-checked={tilted} onClick={toggleTilt} className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-semibold hover:bg-surface">
              <span className="flex items-center gap-3"><Box className="size-[18px] text-ink-2" aria-hidden="true" />3D View</span>
              <span aria-hidden="true" className={cn('relative h-6 w-11 rounded-full transition-colors', tilted ? 'bg-brand-600' : 'bg-line-strong')}>
                <span className={cn('absolute top-0.5 size-5 left-0.5 rounded-full bg-white shadow transition-transform duration-200 ease-smooth', tilted && 'translate-x-5')} />
              </span>
            </button>
            {canRecenter && <RecenterButton busy={locating} onClick={recenter} />}
          </div>
        </div>
      )}
      <div className={cn(card, 'absolute right-3 top-[var(--map-tilt-top,4.75rem)] z-10 flex h-11 lg:hidden', picking && 'hidden')}>
        <button type="button" role="switch" aria-checked={tilted} onClick={toggleTilt} aria-label="3D view" className="inline-flex items-center gap-2 rounded-lg px-3 text-sm font-semibold">
          <Box className="size-4" aria-hidden="true" />{tilted ? '3D' : '2D'}
        </button>
        {canRecenter && <RecenterButton busy={locating} onClick={recenter} />}
      </div>
      {canRecenter && !picking && (
        <div role="status" className="pointer-events-none absolute right-3 top-[calc(var(--map-tilt-top,4.75rem)+3.25rem)] z-10 max-w-[min(18rem,calc(100%-1.5rem))] lg:bottom-4 lg:left-[17rem] lg:right-auto lg:top-auto">
          {note && <p className={cn(card, 'px-3 py-2.5 text-sm text-ink-2 transition-[opacity,translate] duration-200 ease-smooth starting:translate-y-1.5 starting:opacity-0')}>{note}</p>}
        </div>
      )}

      {overlay}

      {failed && !map && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-sunken/90 p-6 text-center text-sm text-ink-2">
          <p>The map could not load. Check your connection and reload. Your reports are still listed beside it.</p>
        </div>
      )}
    </div>
  )
}
