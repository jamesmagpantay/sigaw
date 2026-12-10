import * as maplibregl from 'maplibre-gl'
import { RoadGraph, ringOf, shapeRadii, type RoadLine, type ShapeInput } from '@/lib/impact'
import { ALL_LOOKS, domainFor, hazardLook, type HazardDomain } from '@/lib/hazardZone'
import { patternTiles } from '@/lib/hazardPatterns'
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
      properties: { id: r.report_id, count: r.report_count, pin: hazardLook(r.category_id).color },
    })),
  })
}

export interface PinEntry { marker: maplibregl.Marker; el: HTMLElement; key: string }
const pinKey = (r: ReportView) => `${r.status}|${hazardLook(r.category_id).color}`

const PIN_ICON: Record<ReportView['status'], string> = {
  pending: '<circle cx="15" cy="11" r="5.2" fill="none"/><path d="M15 8v3.2l2.1 1.3" fill="none"/>',
  assigned: '<g transform="translate(9 5) scale(.5)" fill="none"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></g>',
  in_progress: '<g transform="translate(9 5) scale(.5)" fill="none"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></g>',
  resolved: '<path d="M10.6 11.2l3 3 5.2-5.8" fill="none"/>',
}

function pinElement(r: ReportView): HTMLElement {
  const meta = STATUS_META[r.status]
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${r.category.name}, ${meta.label}`)
  btn.title = r.category.name
  btn.style.cssText = 'width:38px;height:38px;padding:0;border:0;background:none;cursor:pointer;display:block'
  btn.innerHTML = `<svg width="38" height="38" viewBox="0 0 30 30" aria-hidden="true" style="display:block;overflow:visible;transform-origin:50% 100%;transition:transform .15s;opacity:${r.status === 'resolved' ? 0.88 : 1};filter:drop-shadow(0 2px 2px rgb(0 0 0 / .3))"><ellipse cx="15" cy="28.3" rx="5" ry="1.4" fill="rgb(0 0 0 / .22)"/><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="${hazardLook(r.category_id).color}" stroke="#fff" stroke-width="1.6"/><g stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${PIN_ICON[r.status]}</g></svg>`
  return btn
}

/** Adds, updates and removes accessible pin buttons so only what changed is touched (cheap while panning). */
export function syncPins(map: maplibregl.Map, pins: Map<string, PinEntry>, reports: ReportView[], visible: boolean, onClick: (r: ReportView) => void): void {
  const want = new Map(visible ? reports.map((r) => [r.report_id, r]) : [])
  pins.forEach((p, id) => {
    const r = want.get(id)
    if (!r || pinKey(r) !== p.key) { p.marker.remove(); pins.delete(id) }
  })
  want.forEach((r, id) => {
    if (pins.has(id)) return
    const el = pinElement(r)
    el.addEventListener('click', (e) => { e.stopPropagation(); onClick(r) })
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.longitude, r.latitude]).addTo(map)
    pins.set(id, { marker, el, key: pinKey(r) })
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

// ------------------------------------------------------------------ simulated impact areas

const SPREAD_MS = 1100
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** Three stacked rings (outer, middle, core) give each area a soft edge with no outline. [scale, opacity] */
const RINGS: [number, number, boolean][] = [[1.3, 0.1, false], [1.14, 0.14, false], [1, 0.2, true]]
const patternOpacity = (k: number): maplibregl.ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], LOD_ZOOM, 0, LOD_ZOOM + 0.7, 0.85 * k]
const opacityExpr = (k: number): maplibregl.ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], LOD_ZOOM, 0, LOD_ZOOM + 0.7, ['*', k, ['get', 'o']]]

/**
 * Impact areas: a soft tint in the hazard's own color, with a minimal line graphic for that hazard type on top
 * (waves for drainage, blades for grass, chevrons for burning, and so on). No outlines. Beneath the 3D buildings.
 */
export function addImpactZones(map: maplibregl.Map, beforeId: string | undefined): void {
  for (const { id, image } of patternTiles()) if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: 2 })
  map.addSource('impact', { type: 'geojson', data: EMPTY_POINTS })
  map.addLayer({
    id: 'impact-fill', type: 'fill', source: 'impact', minzoom: LOD_ZOOM,
    paint: { 'fill-color': ['get', 'c'], 'fill-opacity': opacityExpr(1), 'fill-antialias': true },
  }, beforeId)
  for (const look of ALL_LOOKS) {
    map.addLayer({
      id: `impact-pat-${look.slug}`, type: 'fill', source: 'impact', minzoom: LOD_ZOOM,
      filter: ['all', ['==', ['get', 'core'], 1], ['==', ['get', 'k'], look.slug]],
      paint: { 'fill-pattern': `hz-${look.slug}`, 'fill-opacity': patternOpacity(1), 'fill-antialias': false },
    }, beforeId)
  }
}

/** Streets already loaded in the map's vector tiles (OpenMapTiles layers), as plain lines. */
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

interface Shape {
  input: ShapeInput
  sig: string
  look: { slug: string; color: string }
  from: number[]
  to: number[]
  start: number // performance.now() when the current change began
  roads: boolean
}
interface ImpactState { shapes: Map<string, Shape>; open: ReportView[]; graph: RoadGraph | null; graphLines: number; raf: number; breath: number }
const states = new WeakMap<maplibregl.Map, ImpactState>()

const ease = (p: number) => 1 - (1 - p) ** 3
const progress = (sh: Shape, now: number) => ease(Math.min(1, Math.max(0, (now - sh.start) / SPREAD_MS)))

function features(st: ImpactState, now: number): GeoJSON.Feature[] {
  const out: GeoJSON.Feature[] = []
  for (const r of st.open) {
    const sh = st.shapes.get(r.report_id)
    if (!sh) continue
    const p = progress(sh, now)
    const radii = sh.to.map((v, i) => sh.from[i] + (v - sh.from[i]) * p)
    for (const [k, o, core] of RINGS) {
      out.push({ type: 'Feature', properties: { c: sh.look.color, o, k: sh.look.slug, core: core ? 1 : 0 }, geometry: { type: 'Polygon', coordinates: [ringOf(sh.input, radii, k)] } })
    }
  }
  return out
}

function draw(map: maplibregl.Map, st: ImpactState) {
  st.raf = 0
  const now = performance.now()
  ;(map.getSource('impact') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: features(st, now) })
  const moving = [...st.shapes.values()].some((sh) => now - sh.start < SPREAD_MS)
  if (moving) st.raf = requestAnimationFrame(() => draw(map, st))
}

/** A slow, gentle swell so the areas read as alive. Paused when the tab is hidden or reduced motion is on. */
function startBreathing(map: maplibregl.Map, st: ImpactState) {
  if (reduceMotion()) return
  const t0 = performance.now()
  st.breath = window.setInterval(() => {
    if (document.hidden || !map.getLayer('impact-fill')) return
    const k = 0.88 + 0.12 * Math.sin(((performance.now() - t0) / 3600) * Math.PI * 2)
    map.setPaintProperty('impact-fill', 'fill-opacity', opacityExpr(k))
    for (const look of ALL_LOOKS) map.setPaintProperty(`impact-pat-${look.slug}`, 'fill-opacity', patternOpacity(k))
  }, 100)
  map.once('remove', () => window.clearInterval(st.breath))
}

const spreadsAlongStreets = (d: HazardDomain) => d !== 'land'

/**
 * Draws every open report's impact area. Areas grow smoothly when first seen and whenever the report count changes.
 * Returns how many street-following areas still wait for street data (the caller tries again when the map settles).
 */
export function refreshImpact(map: maplibregl.Map, reports: ReportView[]): number {
  if (!map.getSource('impact')) return 0
  let st = states.get(map)
  if (!st) {
    st = { shapes: new Map(), open: [], graph: null, graphLines: 0, raf: 0, breath: 0 }
    states.set(map, st)
    startBreathing(map, st)
  }
  st.open = reports.filter((r) => r.status !== 'resolved')

  const roads = collectRoads(map)
  if (roads.length !== st.graphLines) { st.graphLines = roads.length; st.graph = roads.length ? new RoadGraph(roads) : null }

  const now = performance.now()
  const animate = !reduceMotion()
  let waiting = 0
  for (const r of st.open) {
    const domain = domainFor(r.category.name)
    const radius = r.impact_radius_m * 2.6
    const sig = `${r.severity_tier}|${radius}`
    const prev = st.shapes.get(r.report_id)
    const needsRoads = spreadsAlongStreets(domain)
    if (needsRoads && !st.graph) waiting++
    if (prev && prev.sig === sig && (prev.roads || !st.graph || !needsRoads)) continue
    const input: ShapeInput = { id: r.report_id, lng: r.longitude, lat: r.latitude, radius, domain }
    const to = shapeRadii(input, st.graph)
    const nowRadii = prev ? prev.to.map((v, i) => prev.from[i] + (v - prev.from[i]) * progress(prev, now)) : to.map((v) => v * 0.1)
    st.shapes.set(r.report_id, {
      input, sig, to, from: animate ? nowRadii : to, start: animate ? now : now - SPREAD_MS,
      look: hazardLook(r.category_id), roads: !!st.graph,
    })
  }
  if (!st.raf) st.raf = requestAnimationFrame(() => draw(map, st))
  return waiting
}
