import { useEffect, useRef, useState, type ReactNode } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Box, Square } from 'lucide-react'
import { AREAS, MAP_CENTER } from '@/data/areas'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import type { ReportView } from '@/api'

/**
 * 3D hazard map (MapLibre GL JS). Uses MapTiler when VITE_MAPTILER_KEY is set,
 * otherwise the free OpenFreeMap vector style so it works without a key.
 */
const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined
const STYLE_URL = KEY
  ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${KEY}`
  : 'https://tiles.openfreemap.org/styles/liberty'

const PITCH_3D = 55
const BEARING_3D = -15

const zonesGeoJSON = {
  type: 'FeatureCollection',
  features: AREAS.map(({ area_id, area_name, bounds: [s, w, n, e] }) => ({
    type: 'Feature',
    properties: { area_id, area_name },
    geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
  })),
} as const

function pinElement(r: ReportView) {
  const meta = STATUS_META[r.status]
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${r.category.name}, ${meta.label}`)
  btn.title = r.category.name
  btn.style.cssText = 'width:30px;height:30px;padding:0;border:0;background:none;cursor:pointer;display:block'
  btn.innerHTML = `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style="display:block;transform-origin:50% 100%;transition:transform .15s;opacity:${r.status === 'resolved' ? 0.75 : 1};filter:drop-shadow(0 2px 2px rgb(0 0 0 / .3))"><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="${meta.pin}" stroke="#fff" stroke-width="1.6"/><circle cx="15" cy="11" r="3.6" fill="#fff"/></svg>`
  return btn
}

export interface LatLng { lat: number; lng: number }

function draftPinElement() {
  const el = document.createElement('div')
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', 'Hazard pin. Drag to adjust.')
  el.style.cssText = 'width:40px;height:40px;cursor:grab'
  el.innerHTML = '<svg width="40" height="40" viewBox="0 0 30 30" aria-hidden="true" style="display:block;filter:drop-shadow(0 3px 3px rgb(0 0 0 / .35))"><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="#e8590c" stroke="#fff" stroke-width="1.6"/><circle cx="15" cy="11" r="3.6" fill="#fff"/></svg>'
  return el
}

export function AwarenessMap({ reports, selectedId, highlightId, onSelect, picking, pin, onPin, focus, overlay, className }: {
  reports: ReportView[]
  selectedId?: string | null
  highlightId?: string | null
  onSelect?: (id: string | null) => void
  /** Pin-placement mode: clicks on the map call onPin instead of clearing the selection. */
  picking?: boolean
  /** The draft pin for a new report (draggable). */
  pin?: LatLng | null
  onPin?: (p: LatLng) => void
  /** Fly to this point whenever the object changes. */
  focus?: (LatLng & { key: number }) | null
  /** Floating content placed over the map (e.g. the selected-report card). */
  overlay?: ReactNode
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLElement }>())
  const draft = useRef<maplibregl.Marker | null>(null)
  const latest = useRef({ reports, onSelect, picking, onPin })
  useEffect(() => { latest.current = { reports, onSelect, picking, onPin } })
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(true)

  // Create the map once.
  useEffect(() => {
    if (!box.current) return
    const map = new maplibregl.Map({
      container: box.current,
      style: STYLE_URL,
      center: [MAP_CENTER[1], MAP_CENTER[0]],
      zoom: 15.5,
      minZoom: 13,
      pitch: PITCH_3D,
      bearing: BEARING_3D,
      maxPitch: 70,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')

    map.on('click', (e) => {
      const { picking: pick, onPin: place, onSelect: select } = latest.current
      if (pick) place?.({ lat: +e.lngLat.lat.toFixed(6), lng: +e.lngLat.lng.toFixed(6) })
      else select?.(null)
    })
    map.on('error', () => { if (!map.isStyleLoaded()) setFailed(true) })
    map.on('load', () => {
      const style = map.getStyle()
      let ext: { id: string } | undefined = style.layers.find((l) => l.type === 'fill-extrusion')
      if (!ext) {
        // Style ships no 3D buildings: add our own from its first vector source.
        const src = Object.entries(style.sources).find(([, s]) => s.type === 'vector')?.[0]
        if (src) {
          const firstSymbol = style.layers.find((l) => l.type === 'symbol')?.id
          map.addLayer({
            id: 'sigaw-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 14,
            paint: { 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] },
          }, firstSymbol)
          ext = map.getStyle().layers.find((l) => l.id === 'sigaw-buildings')
        }
      }
      if (ext) {
        map.setPaintProperty(ext.id, 'fill-extrusion-color', '#f4f2ea')
        map.setPaintProperty(ext.id, 'fill-extrusion-opacity', 0.95)
      }
      // LGU zones go UNDER the 3D buildings so buildings, roads and labels stay legible.
      map.addSource('zones', { type: 'geojson', data: zonesGeoJSON as never })
      map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': '#0f5c4d', 'fill-opacity': 0.06 } }, ext?.id)
      map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': '#0f5c4d', 'line-width': 1.5, 'line-dasharray': [3, 3] } }, ext?.id)
      setReady(true)
    })

    const pins = markers.current
    return () => {
      pins.forEach(({ marker }) => marker.remove())
      pins.clear()
      draft.current?.remove()
      draft.current = null
      map.remove()
      mapRef.current = null
      setReady(false)
    }
  }, [])

  // Sync pins with the reports (accessible <button> markers).
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    markers.current.forEach(({ marker }) => marker.remove())
    markers.current.clear()
    reports.forEach((r) => {
      const el = pinElement(r)
      el.addEventListener('click', (e) => { e.stopPropagation(); latest.current.onSelect?.(r.report_id) })
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.longitude, r.latitude]).addTo(map)
      markers.current.set(r.report_id, { marker, el })
    })
  }, [ready, reports])

  // Enlarge the selected / hovered pin.
  useEffect(() => {
    markers.current.forEach(({ marker, el }, id) => {
      const on = id === selectedId || id === highlightId
      const svg = el.firstElementChild as SVGElement | null
      if (svg) svg.style.transform = on ? 'scale(1.4)' : 'none'
      marker.getElement().style.zIndex = on ? '2' : '1'
    })
  }, [ready, reports, selectedId, highlightId])

  // Fly to the selected report.
  useEffect(() => {
    const map = mapRef.current
    const r = latest.current.reports.find((x) => x.report_id === selectedId)
    if (ready && map && r) map.flyTo({ center: [r.longitude, r.latitude], zoom: Math.max(map.getZoom(), 16), duration: 700 })
  }, [ready, selectedId])

  // Pin-placement mode: crosshair cursor, and existing pins let clicks through.
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.getCanvas().style.cursor = picking ? 'crosshair' : ''
    markers.current.forEach(({ el }) => { el.style.pointerEvents = picking ? 'none' : '' })
  }, [ready, reports, picking])

  // Draft pin for the report being filed.
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    if (!pin) { draft.current?.remove(); draft.current = null; return }
    if (!draft.current) {
      const m = new maplibregl.Marker({ element: draftPinElement(), anchor: 'bottom', draggable: true }).setLngLat([pin.lng, pin.lat]).addTo(map)
      m.on('dragend', () => { const ll = m.getLngLat(); latest.current.onPin?.({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }) })
      draft.current = m
    } else draft.current.setLngLat([pin.lng, pin.lat])
  }, [ready, pin])

  // Fly to a requested point (e.g. after "Use my location").
  useEffect(() => {
    const map = mapRef.current
    if (ready && map && focus) map.flyTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), 17), duration: 700 })
  }, [ready, focus])

  function toggleTilt() {
    const next = !tilted
    setTilted(next)
    mapRef.current?.easeTo({ pitch: next ? PITCH_3D : 0, bearing: next ? BEARING_3D : 0, duration: 600 })
  }

  return (
    <div className={cn('relative overflow-hidden rounded-lg border border-line bg-sunken', className)}>
      {/* maplibre-gl.css sets the map container to position:relative, which beats Tailwind's layered `absolute`.
          So the positioned wrapper is separate and the container just fills it. */}
      <div className="absolute inset-0">
        <div ref={box} role="region" aria-label="3D map of reported hazards" className="size-full" />
      </div>

      <div className="pointer-events-none absolute bottom-16 left-4 z-10 hidden w-40 rounded-lg border border-line bg-surface/95 p-3.5 text-xs shadow-pop lg:block">
        <p className="mb-2 font-semibold">Report status</p>
        <ul className="space-y-1.5">
          {STATUS_ORDER.map((s) => (
            <li key={s} className="flex items-center gap-2 text-ink-2">
              <span className="size-2.5 rounded-full" style={{ background: STATUS_META[s].pin }} aria-hidden="true" />{STATUS_META[s].label}
            </li>
          ))}
        </ul>
      </div>

      <button onClick={toggleTilt} aria-pressed={tilted}
        className="absolute right-3 top-3 z-10 inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm font-semibold shadow-pop hover:bg-sunken lg:bottom-4 lg:left-4 lg:right-auto lg:top-auto lg:w-40 lg:justify-center">
        {tilted ? <Box className="size-4" aria-hidden="true" /> : <Square className="size-4" aria-hidden="true" />}
        {tilted ? '3D view' : '2D view'}
      </button>

      {overlay}

      {failed && !ready && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-sunken/90 p-6 text-center text-sm text-ink-2">
          <p>The map could not load. Check your connection and reload. Your reports are still listed beside it.</p>
        </div>
      )}
    </div>
  )
}
