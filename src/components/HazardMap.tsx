import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Box, Square } from 'lucide-react'
import { STA_MESA_CENTER, BEARING_3D, PITCH_3D } from '@/lib/mapConfig'
import { cn } from '@/lib/cn'
import { createMap, flyToUser, setupLayers } from '@/components/mapKit'
import { useReportLayer } from '@/lib/useReportLayer'
import { useViewportReports } from '@/lib/useViewportReports'
import type { ReportView } from '@/api'
import type { ReportStatus } from '@/types'

/**
 * 3D map for admin, worker and report-detail screens (MapLibre GL JS). Limited to Metro Manila.
 * Pass `reports` for a fixed set, or `lazy` to load only what is in the visible bounds.
 */
export function HazardMap({ reports: fixed, lazy, filter, onViewport, selectedId, onSelect, className = 'h-[28rem]', showAreas = true, flyToSelected = true, locateUser = false }: {
  reports?: ReportView[]
  /** Load reports for the visible bounds only (debounced, cached). */
  lazy?: { status?: ReportStatus[]; areaId?: string }
  /** Client-side filter applied on top of `lazy` results (for example, by category). */
  filter?: (r: ReportView) => boolean
  /** Receives the reports currently in view when `lazy` is set. */
  onViewport?: (rows: ReportView[]) => void
  selectedId?: string | null
  onSelect?: (id: string) => void
  className?: string
  showAreas?: boolean
  flyToSelected?: boolean
  /** Start on the user's location when permitted (otherwise Sta. Mesa, or the single report). */
  locateUser?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(true)
  const first = fixed?.length === 1 ? fixed[0] : undefined
  const start = useRef<[number, number]>(first ? [first.longitude, first.latitude] : STA_MESA_CENTER)
  const startZoom = first ? 16.5 : 15
  const lazyStatus = lazy?.status
  const lazyArea = lazy?.areaId

  useEffect(() => {
    if (!box.current) return
    const m = createMap(box.current, start.current, startZoom)
    m.on('error', () => { if (!m.isStyleLoaded()) setFailed(true) })
    m.on('load', () => { setupLayers(m, { zones: showAreas }); setMap(m); if (locateUser) flyToUser(m, 15) })
    return () => { m.remove(); setMap(null) }
    // The map is created once; props that change later are handled by their own effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loaded = useViewportReports(map, !!lazy, lazyStatus, lazyArea)
  const reports = useMemo(() => (lazy ? (filter ? loaded.filter(filter) : loaded) : fixed ?? []), [lazy, loaded, filter, fixed])

  const emit = useRef(onViewport)
  useEffect(() => { emit.current = onViewport })
  useEffect(() => { if (lazy) emit.current?.(reports) }, [lazy, reports])

  useReportLayer(map, reports, { selectedId, onSelect: (r) => onSelect?.(r.report_id) })

  useEffect(() => {
    const r = reports.find((x) => x.report_id === selectedId)
    if (map && flyToSelected && r) map.flyTo({ center: [r.longitude, r.latitude], zoom: Math.max(map.getZoom(), 16.5), duration: 600 })
    // Only when the selection changes, not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId, flyToSelected])

  function toggleTilt() {
    const next = !tilted
    setTilted(next)
    map?.easeTo({ pitch: next ? PITCH_3D : 0, bearing: next ? BEARING_3D : 0, duration: 600 })
  }

  return (
    <div className={cn('relative overflow-hidden rounded-lg border border-line bg-sunken', className)}>
      {/* The map container sits inside its own absolute wrapper because maplibre-gl.css forces it to position:relative. */}
      <div className="absolute inset-0">
        <div ref={box} role="region" aria-label="3D map of reported hazards" className="size-full" />
      </div>
      <button onClick={toggleTilt} aria-pressed={tilted}
        className="absolute left-3 top-3 z-10 inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm font-semibold shadow-pop hover:bg-sunken">
        {tilted ? <Box className="size-4" aria-hidden="true" /> : <Square className="size-4" aria-hidden="true" />}
        {tilted ? '3D view' : '2D view'}
      </button>
      {failed && !map && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-sunken/90 p-6 text-center text-sm text-ink-2">
          <p>The map could not load. Check your connection and reload.</p>
        </div>
      )}
    </div>
  )
}
