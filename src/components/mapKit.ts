import * as maplibregl from 'maplibre-gl'
import circle from '@turf/circle'
import { effectiveRadius, zoneStyle } from '@/lib/triage'
import { halfWidthFor, patternFor, simulateImpact, type Band, type ImpactBands, type RoadLine } from '@/lib/impact'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { AREAS } from '@/data/areas'
import { STATUS_META } from '@/lib/status'
import { BEARING_3D, inNcr, LOD_ZOOM, MIN_ZOOM, NCR_BOUNDS, PITCH_3D, STYLE_URL } from '@/lib/mapConfig'
import type { ReportView } from '@/api'
import type { FeatureCollection, Polygon } from 'geojson'

/** MapLibre pieces shared by AwarenessMap (citizen home) and HazardMap (admin, worker, report detail). */

// MapLibre 6 ships its worker as a separate file. Bundlers move the main script, so tell it where the worker is.
maplibregl.setWorkerUrl(workerUrl)

export const EMPTY_POINTS: FeatureCollection = { type: 'FeatureCollection', features: [] }

/** Map limited to Metro Manila, tilted for 3D. */
export function createMap(container: HTMLElement, center: [number, number], zoom: number): maplibregl.Map {
  const map = new maplibregl.Map({
    container, style: STYLE_URL, center, zoom, minZoom: MIN_ZOOM, maxBounds: NCR_BOUNDS,
    pitch: PITCH_3D, bearing: BEARING_3D, maxPitch: 70,
  })
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')
  return map
}

/** Recolors the style's 3D buildings off-white (adding them if the style has none). Returns the extrusion layer id. */
export function addBuildings(map: maplibregl.Map): string | undefined {
  const style = map.getStyle()
  let id = style.layers.find((l) => l.type === 'fill-extrusion')?.id
  if (!id) {
    const src = Object.entries(style.sources).find(([, s]) => s.type === 'vector')?.[0]
    if (src) {
      map.addLayer({
        id: 'sigaw-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 14,
        paint: { 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] },
      }, style.layers.find((l) => l.type === 'symbol')?.id)
      id = 'sigaw-buildings'
    }
  }
  if (id) {
    map.setPaintProperty(id, 'fill-extrusion-color', '#f4f2ea')
    map.setPaintProperty(id, 'fill-extrusion-opacity', 0.95)
  }
  return id
}

const zonesGeoJSON: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: AREAS.map(({ area_id, area_name, bounds: [s, w, n, e] }) => ({
    type: 'Feature',
    properties: { area_id, area_name },
    geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
  })),
}

/** LGU demo zones as dashed outlines, placed UNDER the 3D buildings so buildings, roads and labels stay legible. */
export function addAreaZones(map: maplibregl.Map, beforeId: string | undefined): void {
  map.addSource('zones', { type: 'geojson', data: zonesGeoJSON })
  map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': '#0f5c4d', 'fill-opacity': 0.06 } }, beforeId)
  map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': '#0f5c4d', 'line-width': 1.5, 'line-dasharray': [3, 3] } }, beforeId)
}

/** Clustered centroids with counts, shown below the LOD zoom. Each point carries its thread's report_count. */
export function addClusterLayers(map: maplibregl.Map, lodZoom: number): void {
  map.addSource('lod', {
    type: 'geojson', data: EMPTY_POINTS, cluster: true, clusterRadius: 55, clusterMaxZoom: 13,
    clusterProperties: { total: ['+', ['get', 'count']] },
  })
  const font = ['Noto Sans Bold']
  map.addLayer({
    id: 'lod-clusters', type: 'circle', source: 'lod', maxzoom: lodZoom, filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#0f5c4d', 'circle-opacity': 0.9, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
      'circle-radius': ['step', ['get', 'total'], 16, 10, 20, 30, 25],
    },
  })
  map.addLayer({
    id: 'lod-singles', type: 'circle', source: 'lod', maxzoom: lodZoom, filter: ['!', ['has', 'point_count']],
    paint: { 'circle-color': ['get', 'pin'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2, 'circle-radius': 11 },
  })
  map.addLayer({
    id: 'lod-count', type: 'symbol', source: 'lod', maxzoom: lodZoom,
    layout: { 'text-field': ['to-string', ['coalesce', ['get', 'total'], ['get', 'count']]], 'text-size': 12, 'text-font': font, 'text-allow-overlap': true },
    paint: { 'text-color': ['case', ['has', 'point_count'], '#ffffff', '#16231f'] },
  })
  map.on('click', 'lod-clusters', async (e) => {
    const f = e.features?.[0]
    if (!f || f.geometry.type !== 'Point') return
    const src = map.getSource('lod') as maplibregl.GeoJSONSource
    const zoom = await src.getClusterExpansionZoom(Number(f.properties?.cluster_id))
    map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: Math.max(zoom, lodZoom) + 0.1 })
  })
  map.on('mouseenter', 'lod-clusters', () => { map.getCanvas().style.cursor = 'pointer' })
  map.on('mouseleave', 'lod-clusters', () => { map.getCanvas().style.cursor = '' })
}

export function setClusterData(map: maplibregl.Map, reports: ReportView[]): void {
  const src = map.getSource('lod') as maplibregl.GeoJSONSource | undefined
  src?.setData({
    type: 'FeatureCollection',
    features: reports.map((r) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [r.longitude, r.latitude] },
      properties: { id: r.report_id, count: r.report_count, pin: STATUS_META[r.status].pin },
    })),
  })
}

export interface PinEntry { marker: maplibregl.Marker; el: HTMLElement; status: ReportView['status'] }

function pinElement(r: ReportView): HTMLElement {
  const meta = STATUS_META[r.status]
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${r.category.name}, ${meta.label}`)
  btn.title = r.category.name
  btn.style.cssText = 'width:30px;height:30px;padding:0;border:0;background:none;cursor:pointer;display:block'
  btn.innerHTML = `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style="display:block;transform-origin:50% 100%;transition:transform .15s;opacity:${r.status === 'resolved' ? 0.75 : 1};filter:drop-shadow(0 2px 2px rgb(0 0 0 / .3))"><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="${meta.pin}" stroke="#fff" stroke-width="1.6"/><circle cx="15" cy="11" r="3.6" fill="#fff"/></svg>`
  return btn
}

/** Adds, updates and removes accessible pin buttons so only what changed is touched (cheap while panning). */
export function syncPins(map: maplibregl.Map, pins: Map<string, PinEntry>, reports: ReportView[], visible: boolean, onClick: (r: ReportView) => void): void {
  const want = new Map(visible ? reports.map((r) => [r.report_id, r]) : [])
  pins.forEach((p, id) => {
    const r = want.get(id)
    if (!r || r.status !== p.status) { p.marker.remove(); pins.delete(id) }
  })
  want.forEach((r, id) => {
    if (pins.has(id)) return
    const el = pinElement(r)
    el.addEventListener('click', (e) => { e.stopPropagation(); onClick(r) })
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.longitude, r.latitude]).addTo(map)
    pins.set(id, { marker, el, status: r.status })
  })
}

export function emphasizePins(pins: Map<string, PinEntry>, ids: (string | null | undefined)[]): void {
  pins.forEach(({ marker, el }, id) => {
    const on = ids.includes(id)
    const svg = el.firstElementChild as SVGElement | null
    if (svg) svg.style.transform = on ? 'scale(1.4)' : 'none'
    marker.getElement().style.zIndex = on ? '2' : '1'
  })
}

/** Flies to the user's current position when permission is granted and they are inside Metro Manila; otherwise stays put. */
export function flyToUser(map: maplibregl.Map, zoom: number): void {
  if (!('geolocation' in navigator)) return
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { longitude, latitude } = pos.coords
      if (inNcr(longitude, latitude)) map.flyTo({ center: [longitude, latitude], zoom, duration: 1400 })
    },
    () => { /* denied or unavailable: keep the Sta. Mesa fallback */ },
    { enableHighAccuracy: false, timeout: 6000, maximumAge: 60_000 },
  )
}

export const bboxOf = (map: maplibregl.Map): [number, number, number, number] => {
  const b = map.getBounds()
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]
}

/** Everything a report map needs once its style has loaded: 3D buildings, zones beneath them, LOD cluster layers. */
export function setupLayers(map: maplibregl.Map, opts: { zones: boolean }): void {
  const buildings = addBuildings(map)
  if (opts.zones) addAreaZones(map, buildings)
  addImpactZones(map, buildings)
  addClusterLayers(map, LOD_ZOOM)
}

/** Impact-zone polygons (YlGnBu by hazard domain and tier), inserted under the 3D buildings. Shown from the LOD zoom in. */
export function addImpactZones(map: maplibregl.Map, beforeId: string | undefined): void {
  map.addSource('impact', { type: 'geojson', data: EMPTY_POINTS })
  // Each report has three nested bands drawn with the same translucent fill, so the overlap deepens toward the core.
  map.addLayer({ id: 'impact-fill', type: 'fill', source: 'impact', minzoom: LOD_ZOOM, paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': 0.5 } }, beforeId)
  map.addLayer({ id: 'impact-line', type: 'line', source: 'impact', minzoom: LOD_ZOOM, filter: ['==', ['get', 'band'], 'outer'], paint: { 'line-color': ['get', 'outline'], 'line-width': 1.5 } }, beforeId)
}

/** Streets and waterways already loaded in the map's vector tiles (OpenMapTiles layers), as plain lines. */
function collectRoads(map: maplibregl.Map): RoadLine[] {
  const out: RoadLine[] = []
  const add = (geom: GeoJSON.Geometry, hw: number) => {
    if (geom.type === 'LineString') out.push({ coords: geom.coordinates as [number, number][], halfWidth: hw })
    else if (geom.type === 'MultiLineString') geom.coordinates.forEach((c) => out.push({ coords: c as [number, number][], halfWidth: hw }))
  }
  for (const [id, src] of Object.entries(map.getStyle().sources)) {
    if (src.type === 'vector') {
      for (const f of map.querySourceFeatures(id, { sourceLayer: 'transportation' })) {
        const cls = String(f.properties?.class ?? '')
        if (['rail', 'transit', 'ferry', 'aerialway'].includes(cls)) continue
        add(f.geometry, halfWidthFor(cls))
      }
      for (const f of map.querySourceFeatures(id, { sourceLayer: 'waterway' })) add(f.geometry, halfWidthFor(undefined, true))
    } else if (src.type === 'geojson' && id === 'roads') {
      for (const f of map.querySourceFeatures(id)) add(f.geometry, halfWidthFor(String(f.properties?.class ?? '')))
    }
  }
  return out
}

const BANDS: Band[] = ['outer', 'mid', 'core']
const impactCache = new Map<string, ImpactBands>() // simulated footprints, by report + radius + pattern
const attempts = new Map<string, number>()
const runs = new WeakMap<maplibregl.Map, number>()
const zoneKey = (r: ReportView) => `${r.report_id}|${effectiveRadius(r)}|${patternFor(r.category.name)}`

function impactFeatures(reports: ReportView[]): GeoJSON.Feature[] {
  return reports.filter((r) => r.status !== 'resolved').flatMap((r) => {
    const style = zoneStyle(r)
    const sim = impactCache.get(zoneKey(r))
    if (sim) {
      return BANDS.map((band): GeoJSON.Feature => ({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: sim[band] }, properties: { id: r.report_id, band, ...style } }))
    }
    // Until the simulation finishes (or when no streets are loaded), show a plain circle.
    const ring = circle([r.longitude, r.latitude], effectiveRadius(r), { steps: 48, units: 'meters' })
    return [{ ...ring, properties: { id: r.report_id, band: 'outer', ...style } }]
  })
}

/**
 * Draws every open report's simulated impact. Footprints that are not computed yet show as circles first,
 * then are replaced one by one (each in its own task so panning stays smooth). Returns how many are still pending.
 */
export function refreshImpact(map: maplibregl.Map, reports: ReportView[]): number {
  const src = map.getSource('impact') as maplibregl.GeoJSONSource | undefined
  if (!src) return 0
  src.setData({ type: 'FeatureCollection', features: impactFeatures(reports) })

  const todo = reports.filter((r) => r.status !== 'resolved' && !impactCache.has(zoneKey(r)) && (attempts.get(zoneKey(r)) ?? 0) < 3)
  const run = (runs.get(map) ?? 0) + 1
  runs.set(map, run)
  if (todo.length === 0) return 0
  const roads = collectRoads(map)
  let i = 0
  const step = () => {
    if (runs.get(map) !== run || !map.getSource('impact')) return
    const r = todo[i++]
    if (!r) return
    const key = zoneKey(r)
    const pattern = patternFor(r.category.name)
    const result = simulateImpact({ id: r.report_id, lng: r.longitude, lat: r.latitude, radius: effectiveRadius(r), pattern }, roads)
    const tries = (attempts.get(key) ?? 0) + 1
    attempts.set(key, tries)
    // Streets can still be loading: retry a few times, then settle for an open-ground shape.
    const settled = result ?? (tries >= 3 ? simulateImpact({ id: r.report_id, lng: r.longitude, lat: r.latitude, radius: effectiveRadius(r), pattern: 'blob' }, []) : null)
    if (settled) {
      impactCache.set(key, settled)
      src.setData({ type: 'FeatureCollection', features: impactFeatures(reports) })
    }
    setTimeout(step, 0)
  }
  setTimeout(step, 0)
  return todo.length
}
