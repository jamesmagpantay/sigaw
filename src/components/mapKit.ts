import * as maplibregl from 'maplibre-gl'
import { buildFootprint, RoadGraph, type HeatPoint, type RoadLine } from '@/lib/impact'
import { domainFor, RAMPS, type HazardDomain } from '@/lib/hazardZone'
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

// ------------------------------------------------------------------ community impact (heat surface)

const DOMAINS: HazardDomain[] = ['land', 'water', 'critical']
const KERNEL_M = 46 // how far one point's glow reaches, in meters
const M_PER_PX_Z0 = 78_271.5 * Math.cos((14.6 * Math.PI) / 180) // meters per pixel at zoom 0 around Metro Manila
const px = (zoom: number) => (KERNEL_M * 2 ** zoom) / M_PER_PX_Z0
const SPREAD_MS = 1700
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const opacityExpr = (k: number): maplibregl.ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], LOD_ZOOM, 0, LOD_ZOOM + 0.7, k]

/**
 * The impact surface: weighted points drawn as a smooth heat map (no outlines), beneath the 3D buildings.
 * Two sources: 'impact' holds settled footprints, 'impact-live' the ones currently spreading outward.
 */
export function addImpactZones(map: maplibregl.Map, beforeId: string | undefined): void {
  for (const source of ['impact', 'impact-live']) {
    map.addSource(source, { type: 'geojson', data: EMPTY_POINTS })
    for (const d of DOMAINS) {
      map.addLayer({
        id: `${source}-${d}`, type: 'heatmap', source, minzoom: LOD_ZOOM, filter: ['==', ['get', 'd'], d],
        paint: {
          'heatmap-weight': ['*', ['get', 'w'], ['get', 'a']],
          'heatmap-intensity': 1,
          'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 12, px(12), 22, px(22)],
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], ...RAMPS[d].flat()] as maplibregl.ExpressionSpecification,
          'heatmap-opacity': opacityExpr(1),
        },
      }, beforeId)
    }
  }
}

/** Streets and waterways already loaded in the map's vector tiles (OpenMapTiles layers), as plain lines. */
function collectRoads(map: maplibregl.Map): RoadLine[] {
  const out: RoadLine[] = []
  const add = (geom: GeoJSON.Geometry) => {
    if (geom.type === 'LineString') out.push({ coords: geom.coordinates as [number, number][] })
    else if (geom.type === 'MultiLineString') geom.coordinates.forEach((c) => out.push({ coords: c as [number, number][] }))
  }
  for (const [id, src] of Object.entries(map.getStyle().sources)) {
    if (src.type === 'vector') {
      for (const f of map.querySourceFeatures(id, { sourceLayer: 'transportation' })) {
        if (['rail', 'transit', 'ferry', 'aerialway'].includes(String(f.properties?.class ?? ''))) continue
        add(f.geometry)
      }
    } else if (src.type === 'geojson' && id === 'roads') {
      for (const f of map.querySourceFeatures(id)) add(f.geometry)
    }
  }
  return out
}

interface Footprint { sig: string; pts: HeatPoint[]; domain: HazardDomain; withRoads: boolean }
interface ImpactState {
  footprints: Map<string, Footprint>
  seen: Map<string, string>
  spreading: Map<string, number> // report id -> start time
  open: ReportView[]
  graph: RoadGraph | null
  graphLines: number
  raf: number
  breath: number
}
const states = new WeakMap<maplibregl.Map, ImpactState>()

const signature = (r: ReportView) => [r.report_id, r.severity_tier, ...r.entries.map((e) => `${e.reach_lat?.toFixed(5)},${e.reach_lng?.toFixed(5)}`)].join('|')
const lastActivity = (r: ReportView) => Math.max(new Date(r.created_at).getTime(), ...r.entries.map((e) => new Date(e.created_at).getTime()))

function pointsToFeatures(fp: Footprint, alpha: (t: number) => number): GeoJSON.Feature[] {
  return fp.pts.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { d: fp.domain, w: p.w, a: alpha(p.t) } }))
}

function drawSettled(map: maplibregl.Map, st: ImpactState) {
  const features = st.open.filter((r) => !st.spreading.has(r.report_id)).flatMap((r) => {
    const fp = st.footprints.get(r.report_id)
    return fp ? pointsToFeatures(fp, () => 1) : []
  })
  ;(map.getSource('impact') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features })
}

/** Spreads each changed footprint outward from the hazard toward the reporters it reached. */
function frame(map: maplibregl.Map, st: ImpactState) {
  st.raf = 0
  const now = performance.now()
  const features: GeoJSON.Feature[] = []
  let finished = false
  for (const [id, start] of st.spreading) {
    const p = (now - start) / SPREAD_MS
    const fp = st.footprints.get(id)
    if (p >= 1 || !fp) { st.spreading.delete(id); finished = true; continue }
    const eased = 1 - (1 - p) ** 3
    features.push(...pointsToFeatures(fp, (t) => { const x = Math.min(1, Math.max(0, (eased * 1.3 - t) / 0.3)); return x * x * (3 - 2 * x) }))
  }
  ;(map.getSource('impact-live') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features })
  if (finished) drawSettled(map, st)
  if (st.spreading.size > 0) st.raf = requestAnimationFrame(() => frame(map, st))
}

/** A slow, gentle swell so the impact reads as alive. Paused when the tab is hidden or reduced motion is on. */
function startBreathing(map: maplibregl.Map, st: ImpactState) {
  if (reduceMotion()) return
  const t0 = performance.now()
  st.breath = window.setInterval(() => {
    if (document.hidden || !map.getSource('impact')) return
    const k = 0.92 + 0.08 * Math.sin(((performance.now() - t0) / 3800) * Math.PI * 2)
    for (const source of ['impact', 'impact-live']) for (const d of DOMAINS) map.setPaintProperty(`${source}-${d}`, 'heatmap-opacity', opacityExpr(k))
  }, 100)
  map.once('remove', () => window.clearInterval(st.breath))
}

/**
 * Draws every open report's community impact. Returns how many reports still wait for street data
 * (the caller tries again when the map settles) so arms can follow real streets.
 */
export function refreshImpact(map: maplibregl.Map, reports: ReportView[]): number {
  if (!map.getSource('impact')) return 0
  let st = states.get(map)
  if (!st) {
    st = { footprints: new Map(), seen: new Map(), spreading: new Map(), open: [], graph: null, graphLines: 0, raf: 0, breath: 0 }
    states.set(map, st)
    startBreathing(map, st)
  }
  st.open = reports.filter((r) => r.status !== 'resolved')

  const roads = collectRoads(map)
  if (roads.length !== st.graphLines) { st.graphLines = roads.length; st.graph = roads.length ? new RoadGraph(roads) : null }

  let waiting = 0
  const animate = !reduceMotion()
  for (const r of st.open) {
    const sig = signature(r)
    const prev = st.footprints.get(r.report_id)
    const hasReach = r.entries.some((e) => e.reach_lat !== null)
    const upgrade = !!prev && !prev.withRoads && !!st.graph && hasReach
    if (!prev || prev.sig !== sig || upgrade) {
      const reach = r.entries.filter((e) => e.reach_lat !== null && e.reach_lng !== null).map((e) => ({ lat: e.reach_lat as number, lng: e.reach_lng as number }))
      st.footprints.set(r.report_id, {
        sig, domain: domainFor(r.category.name), withRoads: !!st.graph,
        pts: buildFootprint({ id: r.report_id, lng: r.longitude, lat: r.latitude, tier: r.severity_tier, reach }, st.graph),
      })
      // Spread it visibly only for something that just changed while we were watching, never for a report we merely panned to.
      const before = st.seen.get(r.report_id)
      const fresh = before === undefined && Date.now() - lastActivity(r) < 90_000
      if (animate && !upgrade && ((before !== undefined && before !== sig) || fresh)) st.spreading.set(r.report_id, performance.now())
    }
    st.seen.set(r.report_id, sig)
    if (hasReach && !st.graph) waiting++
  }
  drawSettled(map, st)
  if (st.spreading.size > 0 && !st.raf) st.raf = requestAnimationFrame(() => frame(map, st))
  return waiting
}
