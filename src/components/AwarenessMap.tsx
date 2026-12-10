import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Box, Square } from 'lucide-react'
import { STA_MESA_CENTER, BEARING_3D, PITCH_3D } from '@/lib/mapConfig'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import { createMap, flyToUser, setupLayers } from '@/components/mapKit'
import { ZONE_LEGEND } from '@/lib/hazardZone'
import { useReportLayer } from '@/lib/useReportLayer'
import { useViewportReports } from '@/lib/useViewportReports'
import type { ReportView } from '@/api'

/**
 * Citizen 3D hazard map (MapLibre GL JS, OpenFreeMap tiles). Limited to Metro Manila.
 * Opens on the user's location when permitted, otherwise Sta. Mesa. Loads only the reports in view.
 */
export interface LatLng { lat: number; lng: number }

/** The report pin, fixed at the middle of the map. The map moves under it, so the tip is exactly where the hazard goes. */
function CenterPin() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-10" aria-hidden="true">
      <div className="absolute left-1/2 top-0 size-24 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-signal/70 motion-reduce:hidden" />
      <div className="absolute left-1/2 top-0 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-600/80 bg-brand-600/10" />
      <svg width="48" height="48" viewBox="0 0 30 30" className="absolute -left-6 -top-12 drop-shadow-[0_4px_4px_rgba(0,0,0,.35)]"><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="#ff4d2e" stroke="#fff" strokeWidth="1.6" /><circle cx="15" cy="11" r="3.6" fill="#fff" /></svg>
      <div className="absolute left-7 -top-12 w-56 rounded-md bg-surface px-3 py-2 shadow-pop">
        <p className="font-display text-sm font-bold uppercase tracking-wide">Pin hazard here</p>
        <p className="text-xs text-ink-2">Drag the map or click to adjust</p>
      </div>
    </div>
  )
}

export function AwarenessMap({ pinned, selectedId, highlightId, onSelect, picking, onPin, focus, overlay, className }: {
  /** Always shown on the map (for example the citizen's own reports), in addition to whatever is in view. */
  pinned?: ReportView[]
  selectedId?: string | null
  highlightId?: string | null
  onSelect?: (report: ReportView | null) => void
  /** Pin-placement mode: a pin stays fixed at the middle of the map and onPin gets the map center whenever it settles. Clicks move the map there. */
  picking?: boolean
  onPin?: (p: LatLng) => void
  /** Fly to this point whenever the object changes. */
  focus?: (LatLng & { key: number }) | null
  /** Floating content placed over the map (e.g. the selected-report card). */
  overlay?: ReactNode
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(true)
  const latest = useRef({ onSelect, picking, onPin })
  useEffect(() => { latest.current = { onSelect, picking, onPin } })

  useEffect(() => {
    if (!box.current) return
    const m = createMap(box.current, STA_MESA_CENTER, 15.5)
    m.on('click', (e) => {
      const { picking: pick, onSelect: select } = latest.current
      if (pick) m.easeTo({ center: e.lngLat, duration: 450 })
      else select?.(null)
    })
    m.on('moveend', () => {
      const { picking: pick, onPin: place } = latest.current
      if (pick) { const c = m.getCenter(); place?.({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }) }
    })
    m.on('error', () => { if (!m.isStyleLoaded()) setFailed(true) })
    m.on('load', () => { setupLayers(m, { zones: true }); setMap(m); flyToUser(m, 15.5) })
    return () => {
      m.remove()
      setMap(null)
    }
  }, [])

  const inView = useViewportReports(map, true, undefined, undefined)
  const reports = useMemo(() => {
    const byId = new Map<string, ReportView>()
    for (const r of [...inView, ...(pinned ?? [])]) byId.set(r.report_id, r)
    return [...byId.values()]
  }, [inView, pinned])

  useReportLayer(map, reports, { selectedId, highlightId, picking, onSelect: (r) => onSelect?.(r) })

  // Fly to the selected report.
  useEffect(() => {
    const r = reports.find((x) => x.report_id === selectedId)
    if (map && r) map.flyTo({ center: [r.longitude, r.latitude], zoom: Math.max(map.getZoom(), 16), duration: 700 })
    // Only when the selection changes, not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId])

  // While filing a report the pin sits at the map center, so report where the center is as soon as that mode starts.
  useEffect(() => {
    if (!map || !picking) return
    const c = map.getCenter()
    latest.current.onPin?.({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) })
  }, [map, picking])

  // Fly to a requested point (e.g. after "Use my location").
  useEffect(() => {
    if (map && focus) map.flyTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), 17), duration: 700 })
  }, [map, focus])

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

      {picking && <CenterPin />}

      {!picking && (
        <>
        <div className="pointer-events-none absolute bottom-16 left-4 z-10 hidden w-44 rounded-lg border border-line bg-surface/95 p-3.5 text-xs shadow-pop lg:block">
          <p className="mb-2 font-semibold">Report status</p>
          <ul className="space-y-1.5">
            {STATUS_ORDER.map((s) => (
              <li key={s} className="flex items-center gap-2 text-ink-2">
                <span className="size-2.5 rounded-full" style={{ background: STATUS_META[s].pin }} aria-hidden="true" />{STATUS_META[s].label}
              </li>
            ))}
          </ul>
          <p className="mb-2 mt-3 border-t border-line pt-3 font-semibold">Impact area</p>
          <ul className="space-y-1.5">
            {ZONE_LEGEND.map((z) => (
              <li key={z.label} className="flex items-center gap-2 text-ink-2">
                <span className="size-2.5 rounded-sm" style={{ background: z.color }} aria-hidden="true" />{z.label}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-ink-3">Shaded by hazard type. It grows with the number of reports.</p>
        </div>

        <button onClick={toggleTilt} aria-pressed={tilted}
          className="absolute right-3 top-3 z-10 inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm font-semibold shadow-pop hover:bg-sunken lg:bottom-4 lg:left-4 lg:right-auto lg:top-auto lg:w-40 lg:justify-center">
          {tilted ? <Box className="size-4" aria-hidden="true" /> : <Square className="size-4" aria-hidden="true" />}
          {tilted ? '3D view' : '2D view'}
        </button>
        </>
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
