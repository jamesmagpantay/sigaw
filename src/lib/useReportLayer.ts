import { useEffect, useRef, useState } from 'react'
import type * as maplibregl from 'maplibre-gl'
import { emphasizePins, refreshImpact, setClusterData, syncPins, type PinEntry } from '@/components/mapKit'
import { isReporter } from '@/lib/cluster'
import { LOD_ZOOM } from '@/lib/mapConfig'
import type { ReportView } from '@/api'

/**
 * Level of detail for report markers.
 * Zoomed out (below LOD_ZOOM): clustered centroids with counts, drawn by a GeoJSON layer.
 * Zoomed in: one accessible pin button per report.
 */
export function useReportLayer(map: maplibregl.Map | null, reports: ReportView[], opts: {
  selectedId?: string | null
  highlightId?: string | null
  picking?: boolean
  /** This citizen's reports are pins and everyone else's are illustrated symbols. Without it, all are pins. */
  viewerId?: string
  onSelect?: (r: ReportView) => void
}): boolean {
  const { selectedId, highlightId, picking, viewerId, onSelect } = opts
  const pins = useRef(new Map<string, PinEntry>())
  const click = useRef(onSelect)
  useEffect(() => { click.current = onSelect })
  const [detailed, setDetailed] = useState(true)

  useEffect(() => {
    if (!map) return
    const update = () => setDetailed(map.getZoom() >= LOD_ZOOM)
    update()
    map.on('zoom', update)
    const registry = pins.current
    return () => {
      map.off('zoom', update)
      registry.forEach((p) => p.marker.remove())
      registry.clear()
    }
  }, [map])

  useEffect(() => {
    if (!map) return
    syncPins(map, pins.current, reports, detailed, (r) => click.current?.(r), viewerId ? (r) => !isReporter(r, viewerId) : undefined)
    setClusterData(map, reports)
    // Streets for the simulation may still be loading: look again once the map settles (a few times at most).
    let cancelled = false
    const draw = (left: number) => { if (!cancelled && refreshImpact(map, reports) > 0 && left > 0) map.once('idle', () => draw(left - 1)) }
    draw(2)
    return () => { cancelled = true }
  }, [map, reports, detailed, viewerId])

  useEffect(() => { emphasizePins(pins.current, [selectedId, highlightId]) }, [reports, detailed, selectedId, highlightId])

  useEffect(() => {
    if (!map) return
    map.getCanvas().style.cursor = picking ? 'crosshair' : ''
    pins.current.forEach(({ el }) => { el.style.pointerEvents = picking ? 'none' : '' })
  }, [map, reports, detailed, picking])

  return detailed
}
