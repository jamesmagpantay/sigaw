import * as maplibregl from 'maplibre-gl'
import { RoadGraph, ringOf, shapeRadii, type RoadLine, type ShapeInput } from '@/lib/impact'
import { domainFor, hazardLook, shade, type HazardDomain } from '@/lib/hazardZone'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { hazardArtFor } from '@/components/hazardArt'
import { AREAS } from '@/data/areas'
import { STATUS_META } from '@/lib/status'
import { radiusForCount } from '@/lib/cluster'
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
    pitch: PITCH_3D, bearing: BEARING_3D, maxPitch: 70, attributionControl: false,
  })
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
  // Compact attribution opens by itself on first draw; start it folded to the (i) button.
  map.once('load', () => container.querySelectorAll('.maplibregl-compact-show').forEach((el) => { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open') }))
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

/** Makes one zone (the worker's own area) stand out from the others. */
export function emphasizeZone(map: maplibregl.Map, areaId: string): void {
  const own: maplibregl.ExpressionSpecification = ['==', ['get', 'area_id'], areaId]
  map.setPaintProperty('zones-fill', 'fill-opacity', ['case', own, 0.12, 0.02])
  map.setPaintProperty('zones-line', 'line-width', ['case', own, 2.5, 1])
  map.setPaintProperty('zones-line', 'line-opacity', ['case', own, 1, 0.45])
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
    paint: { 'circle-color': ['get', 'pin'], 'circle-radius': 11 },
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
const pinKey = (r: ReportView, others: boolean) => `${r.status}|${hazardLook(r.category_id).color}|${others}`

/** Solid white glyph per hazard type, drawn in a 16 x 16 box. `bg` shows through as the cut-outs. */
const GLYPH: Record<string, (bg: string) => string> = {
  drainage: (bg) => `<rect x="1.5" y="3" width="13" height="10" rx="2.5" fill="#fff"/><g fill="${bg}"><rect x="4" y="5" width="1.8" height="6" rx=".9"/><rect x="7.1" y="5" width="1.8" height="6" rx=".9"/><rect x="10.2" y="5" width="1.8" height="6" rx=".9"/></g>`,
  flooding: () => '<path d="M8 1C8 1 2.6 6.8 2.6 10.2a5.4 5.4 0 0 0 10.8 0C13.4 6.8 8 1 8 1Z" fill="#fff"/>',
  grass: () => '<g fill="#fff"><path d="M8 15C6.8 11 6 7 8 1c2 6 1.2 10 0 14Z"/><path d="M4.5 15C3 12 2 8.5 3 5c2 3 2.8 6.5 1.5 10Z"/><path d="M11.5 15C13 12 14 8.5 13 5c-2 3-2.8 6.5-1.5 10Z"/></g>',
  dumping: (bg) => `<g fill="#fff"><rect x="2" y="3" width="12" height="2.4" rx="1.2"/><rect x="6" y="1" width="4" height="2.4" rx="1"/><path d="M3.4 6.6h9.2l-.8 7.4a1.4 1.4 0 0 1-1.4 1.2H5.6A1.4 1.4 0 0 1 4.2 14Z"/></g><g fill="${bg}"><rect x="6.1" y="8" width="1.4" height="5" rx=".7"/><rect x="8.5" y="8" width="1.4" height="5" rx=".7"/></g>`,
  tree: () => '<g fill="#fff"><circle cx="8" cy="6" r="5"/><rect x="6.8" y="9" width="2.4" height="6.2" rx="1"/></g>',
  streetlight: (bg) => `<g fill="#fff"><path d="M8 .8a5.2 5.2 0 0 0-3 9.5V12h6v-1.7A5.2 5.2 0 0 0 8 .8Z"/><rect x="5.2" y="12.6" width="5.6" height="2.2" rx="1.1"/></g><rect x="5.6" y="10" width="4.8" height="1" rx=".5" fill="${bg}"/>`,
  manhole: (bg) => `<circle cx="8" cy="8" r="7" fill="#fff"/><circle cx="8" cy="8" r="4.2" fill="${bg}"/><circle cx="8" cy="8" r="1.8" fill="#fff"/>`,
  burning: () => '<path d="M8.6 .8C9.4 4 13 5.8 13 10a5 5 0 0 1-10 0c0-1.9.9-3.3 2-4.4.2 1.2.7 1.9 1.4 2.3C6.2 5.4 6.9 2.9 8.6.8Z" fill="#fff"/>',
  road: (bg) => `<path d="M5.4 1h5.2L14.6 15H1.4Z" fill="#fff"/><g fill="${bg}"><rect x="7.2" y="3" width="1.6" height="2.4" rx=".6"/><rect x="7.2" y="7.2" width="1.6" height="2.4" rx=".6"/><rect x="7.2" y="11.4" width="1.6" height="2.4" rx=".6"/></g>`,
  poles: () => '<path d="M9.6 .6 2.8 9h4.3l-1 6.4L13.2 7H8.9Z" fill="#fff"/>',
  generic: (bg) => `<circle cx="8" cy="8" r="7" fill="#fff"/><g fill="${bg}"><rect x="7" y="3.6" width="2" height="5.4" rx="1"/><circle cx="8" cy="11.6" r="1.1"/></g>`,
}
const BADGE: Record<ReportView['status'], string> = {
  pending: '<circle cx="0" cy="0" r="3" fill="none" stroke-width="1.3"/><path d="M0 -1.6V0l1.2.8" fill="none" stroke-width="1.3"/>',
  assigned: '<path d="M-2.2 0H2M0 -2l2 2-2 2" fill="none" stroke-width="1.4"/>',
  in_progress: '<path d="M-2 .2A2.2 2.2 0 0 1 1.7 -1.3M2 -.2A2.2 2.2 0 0 1 -1.7 1.3" fill="none" stroke-width="1.3"/>',
  resolved: '<path d="M-2.2 .1 -.6 1.7 2.3 -1.6" fill="none" stroke-width="1.6"/>',
}
const STATUS_DOT: Record<ReportView['status'], string> = { pending: '#f59a23', assigned: '#2f8fe8', in_progress: '#6c5ce7', resolved: '#16a34a' }

/**
 * Flat, chunky pin: a solid body in the hazard type's color, a darker lip underneath, a solid white glyph for the
 * hazard type, and a small badge for the report's status. No outline.
 */
function pinElement(r: ReportView): HTMLElement {
  const meta = STATUS_META[r.status]
  const look = hazardLook(r.category_id)
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${r.category.name}, ${meta.label}`)
  btn.title = r.category.name
  btn.style.cssText = 'width:40px;height:40px;padding:0;border:0;background:none;cursor:pointer;display:block'
  const body = 'M15 27.4C8.2 19 4.8 15 4.8 11a10.2 10.2 0 0 1 20.4 0c0 4-3.4 8-10.2 16.4Z'
  btn.innerHTML = `<svg width="40" height="40" viewBox="0 0 30 30" aria-hidden="true" style="display:block;overflow:visible;transform-origin:50% 100%;transition:transform .15s;opacity:${r.status === 'resolved' ? 0.82 : 1}"><ellipse cx="15" cy="28.6" rx="5.2" ry="1.3" fill="rgb(0 0 0 / .2)"/><path d="${body}" transform="translate(0 1.6)" fill="${shade(look.color, 0.3)}"/><path d="${body}" fill="${look.color}"/><g transform="translate(9.4 5.4) scale(.7)">${(GLYPH[look.slug] ?? GLYPH.generic)(look.color)}</g><g transform="translate(23 4.4)"><circle r="4.6" fill="#fff"/><g stroke="${STATUS_DOT[r.status]}" stroke-linecap="round" stroke-linejoin="round" fill="none">${BADGE[r.status]}</g></g></svg>`
  return btn
}

/** Width of those pictures: the same as the base map's own icons (bus stops, parks), so pins stand out, with the same thin white edge.
 *  The tap area is larger. */
const SYMBOL_PX = 24
const SYMBOL_TAP_PX = 36

/** Someone else's report on the citizen map: a flat illustration of the hazard instead of a pin, with the same status badge. */
function symbolElement(r: ReportView): HTMLElement {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${r.category.name}, ${STATUS_META[r.status].label}, reported by someone else`)
  btn.title = `${r.category.name}, reported by someone else`
  btn.style.cssText = `width:${SYMBOL_TAP_PX}px;height:${SYMBOL_TAP_PX}px;padding:0;border:0;background:none;cursor:pointer;display:flex;align-items:flex-end;justify-content:center`
  btn.innerHTML = `<svg width="${SYMBOL_PX}" height="${SYMBOL_PX}" viewBox="0 0 48 48" aria-hidden="true" style="display:block;overflow:visible;transform-origin:50% 90%;transition:transform .15s;filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff);opacity:${r.status === 'resolved' ? 0.82 : 1}">${hazardArtFor(r.category_id)}<g transform="translate(47 3) scale(2.3)"><circle r="4.6" fill="#fff"/><g stroke="${STATUS_DOT[r.status]}" stroke-linecap="round" stroke-linejoin="round" fill="none">${BADGE[r.status]}</g></g></svg>`
  return btn
}

/** Adds, updates and removes accessible pin buttons so only what changed is touched (cheap while panning). */
export function syncPins(map: maplibregl.Map, pins: Map<string, PinEntry>, reports: ReportView[], visible: boolean, onClick: (r: ReportView) => void, isOthers: (r: ReportView) => boolean = () => false): void {
  const want = new Map(visible ? reports.map((r) => [r.report_id, r]) : [])
  pins.forEach((p, id) => {
    const r = want.get(id)
    if (!r || pinKey(r, isOthers(r)) !== p.key) { p.marker.remove(); pins.delete(id) }
  })
  want.forEach((r, id) => {
    if (pins.has(id)) return
    const others = isOthers(r)
    const el = others ? symbolElement(r) : pinElement(r)
    el.addEventListener('click', (e) => { e.stopPropagation(); onClick(r) })
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.longitude, r.latitude]).addTo(map)
    pins.set(id, { marker, el, key: pinKey(r, others) })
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
  addDraftLayers(map, buildings)
  addClusterLayers(map, LOD_ZOOM)
}

// ------------------------------------------------------------------ simulated impact areas

const SPREAD_MS = 1100
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** Three stacked rings (outer, middle, core) give each area a soft edge with no outline. [scale, opacity] */
const RINGS: [number, number][] = [[1.3, 0.14], [1.14, 0.22], [1, 0.42]]
const opacityExpr = (k: number): maplibregl.ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], LOD_ZOOM, 0, LOD_ZOOM + 0.7, ['*', k, ['get', 'o']]]

/** Impact areas: soft filled shapes in the hazard type's own vibrant color, with no outlines, beneath the 3D buildings. */
export function addImpactZones(map: maplibregl.Map, beforeId: string | undefined): void {
  map.addSource('impact', { type: 'geojson', data: EMPTY_POINTS })
  map.addLayer({
    id: 'impact-fill', type: 'fill', source: 'impact', minzoom: LOD_ZOOM,
    paint: { 'fill-color': ['get', 'c'], 'fill-opacity': opacityExpr(1), 'fill-antialias': true },
  }, beforeId)
}

// ------------------------------------------------------------------ the area a new report will cover

/** Where the report form's pin is, and which hazard is picked. The area follows both live. */
export interface DraftArea { lat: number; lng: number; name: string; color: string }

/** The preview area: the same soft rings as a reported hazard, plus a low raised plate under the pin. */
export function addDraftLayers(map: maplibregl.Map, beforeId: string | undefined): void {
  map.addSource('draft', { type: 'geojson', data: EMPTY_POINTS })
  map.addLayer({
    id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['get', 'k'], 'zone'],
    paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.4, ['get', 'o']], 'fill-antialias': true, 'fill-color-transition': { duration: 250 } },
  }, beforeId)
  // White areas vanish on a light map, so the neutral one gets a thin edge. Colored areas stay edgeless like the others.
  map.addLayer({
    id: 'draft-edge', type: 'line', source: 'draft', filter: ['==', ['get', 'k'], 'edge'],
    paint: { 'line-color': '#94a3b8', 'line-width': 1.25, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.4, ['get', 'o']] },
  }, beforeId)
  map.addLayer({
    id: 'draft-plate', type: 'fill-extrusion', source: 'draft', filter: ['==', ['get', 'k'], 'plate'],
    paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': 3, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.4, 0.55], 'fill-extrusion-color-transition': { duration: 250 } },
  })
}

const drafts = new WeakMap<maplibregl.Map, { radii: number[]; domain: HazardDomain }>()

/**
 * Shows the area a report would cover at the pin, in the picked hazard's own color (null clears it).
 * `rebuild` re-reads the streets (water and critical hazards follow them); while the map is being dragged the
 * last shape just moves with the pin.
 */
export function setDraftImpact(map: maplibregl.Map, d: DraftArea | null, rebuild: boolean): void {
  const src = map.getSource('draft') as maplibregl.GeoJSONSource | undefined
  if (!src) return
  if (!d) { src.setData(EMPTY_POINTS); drafts.delete(map); return }
  const domain = domainFor(d.name)
  const input: ShapeInput = { id: 'draft', lng: d.lng, lat: d.lat, radius: radiusForCount(1) * 2.6, domain }
  let st = drafts.get(map)
  if (!st || rebuild || st.domain !== domain) {
    const roads = spreadsAlongStreets(domain) ? collectRoads(map) : []
    st = { radii: shapeRadii(input, roads.length ? new RoadGraph(roads) : null), domain }
    drafts.set(map, st)
  }
  const poly = (k: number) => ({ type: 'Polygon' as const, coordinates: [ringOf(input, st!.radii, k)] })
  src.setData({
    type: 'FeatureCollection',
    features: [
      ...RINGS.map(([k, o]): GeoJSON.Feature => ({ type: 'Feature', properties: { k: 'zone', c: d.color, o: d.color.toLowerCase() === '#ffffff' ? Math.min(0.8, o * 1.9) : Math.min(0.38, o * 1) }, geometry: poly(k) })),
      { type: 'Feature', properties: { k: 'plate', c: d.color }, geometry: poly(0.2) },
      ...(d.color.toLowerCase() === '#ffffff' ? [{ type: 'Feature', properties: { k: 'edge', o: 0.7 }, geometry: { type: 'LineString', coordinates: ringOf(input, st.radii, 1) } } as GeoJSON.Feature] : []),
    ],
  })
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
    for (const [k, o] of RINGS) {
      out.push({ type: 'Feature', properties: { c: sh.look.color, o }, geometry: { type: 'Polygon', coordinates: [ringOf(sh.input, radii, k)] } })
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
