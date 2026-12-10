import polygonClipping from 'polygon-clipping'

/**
 * Simulated impact footprint of a hazard.
 * Instead of a plain circle, the footprint follows what the hazard would really affect:
 *  - road_blockage: spreads along the street network from the pin (a fallen tree on a road closes the road both ways)
 *  - flood_spread:  spreads along streets and waterways, wider than a blockage
 *  - road_corridor: a narrow stretch of the street (for example, a dark street from a broken streetlight)
 *  - plume:         smoke stretched downwind (assumed demo wind, not live weather)
 *  - blob:          an irregular patch on open ground
 * Each result is three nested bands (core, middle, outer). Drawn with the same translucent fill, the
 * overlap makes the middle of the zone read as the most affected.
 *
 * This is a visual simulation for triage, not an engineering model. Pure functions: no map or DOM access.
 */
export type ImpactPattern = 'road_blockage' | 'flood_spread' | 'road_corridor' | 'plume' | 'blob'
export type Ring = [number, number][]
export type MultiPoly = Ring[][]
export type Band = 'outer' | 'mid' | 'core'

export interface RoadLine { coords: [number, number][]; halfWidth: number }
export interface ImpactInput { id: string; lng: number; lat: number; radius: number; pattern: ImpactPattern }
export type ImpactBands = Record<Band, MultiPoly>

export const PATTERN_LABEL: Record<ImpactPattern, string> = {
  road_blockage: 'Spreads along the street, blocking it both ways',
  flood_spread: 'Spreads along streets and waterways',
  road_corridor: 'Affects the stretch of street around it',
  plume: 'Smoke drifting downwind (assumed wind)',
  blob: 'Spreads over the open ground around it',
}

export function patternFor(categoryName: string): ImpactPattern {
  const n = categoryName.toLowerCase()
  if (/tree|road|pole|wire|manhole/.test(n)) return 'road_blockage'
  if (/flood|drain/.test(n)) return 'flood_spread'
  if (/street ?light|light/.test(n)) return 'road_corridor'
  if (/burn|fire|smoke/.test(n)) return 'plume'
  return 'blob'
}

/** Half-width in meters for a road class (OpenMapTiles `class` values). */
export function halfWidthFor(cls: string | undefined, isWaterway = false): number {
  if (isWaterway) return 6
  switch (cls) {
    case 'motorway': case 'trunk': return 14
    case 'primary': return 11
    case 'secondary': return 9
    case 'tertiary': return 8
    case 'minor': case 'service': case 'track': return 6
    case 'path': case 'pedestrian': return 3
    default: return 6
  }
}

const BANDS: Band[] = ['outer', 'mid', 'core']
/** Reach as a fraction of the budget, and street-width multiplier, per band. */
const REACH: Record<Band, number> = { core: 0.35, mid: 0.7, outer: 1 }
const WIDTH: Record<Band, number> = { core: 1, mid: 1.6, outer: 2.4 }
const WIND_BEARING_DEG = 225 // toward the southwest: the December northeast monsoon (amihan). Demo assumption.
const START_SNAP_M = 45

interface P { x: number; y: number }
const M_PER_DEG_LAT = 110_540
const mPerDegLng = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180)

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967295
}

const poly = (pts: P[]): Ring[] => [[...pts, pts[0]].map((p): [number, number] => [p.x, p.y])]

function ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, wobble: { a: number; p1: number; p2: number }): P[] {
  const pts: P[] = []
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2
    const k = 1 + wobble.a * (0.6 * Math.sin(3 * t + wobble.p1) + 0.4 * Math.sin(5 * t + wobble.p2))
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k
    pts.push({ x: cx + x * Math.cos(rot) - y * Math.sin(rot), y: cy + x * Math.sin(rot) + y * Math.cos(rot) })
  }
  return pts
}

/** A rectangle along a→b with half-width w, extended by `cap` at both ends so neighbors overlap at corners. */
function capsule(a: P, b: P, w: number, cap: number): Ring[] {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
  const ux = dx / len, uy = dy / len, nx = -uy * w, ny = ux * w
  const ax = a.x - ux * cap, ay = a.y - uy * cap, bx = b.x + ux * cap, by = b.y + uy * cap
  return poly([{ x: ax + nx, y: ay + ny }, { x: bx + nx, y: by + ny }, { x: bx - nx, y: by - ny }, { x: ax - nx, y: ay - ny }])
}

interface Edge { to: number; len: number; hw: number }

/** Streets as a graph (nodes snapped to 0.5 m), then a shortest-path spread from the point nearest the pin. */
function roadReach(roads: RoadLine[], lng0: number, lat0: number, budget: number): { band: Band; pieces: { a: P; b: P; hw: number }[] }[] | null {
  const kx = mPerDegLng(lat0)
  const toM = (c: [number, number]): P => ({ x: (c[0] - lng0) * kx, y: (c[1] - lat0) * M_PER_DEG_LAT })
  const ids = new Map<string, number>()
  const pts: P[] = []
  const adj: Edge[][] = []
  const edges: { u: number; v: number; hw: number }[] = []
  const seen = new Set<string>()
  const node = (p: P) => {
    const k = `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`
    let i = ids.get(k)
    if (i === undefined) { i = pts.length; ids.set(k, i); pts.push(p); adj.push([]) }
    return i
  }
  let best = { d: Infinity, u: -1, v: -1, t: 0 }
  const cull = budget + 60
  for (const road of roads) {
    const m = road.coords.map(toM)
    for (let i = 0; i + 1 < m.length; i++) {
      const a = m[i], b = m[i + 1]
      if (Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y), Math.hypot((a.x + b.x) / 2, (a.y + b.y) / 2)) > cull * 1.5 && Math.max(Math.abs(a.x), Math.abs(a.y)) > cull * 2) continue
      const u = node(a), v = node(b)
      if (u === v) continue
      const key = u < v ? `${u}-${v}` : `${v}-${u}`
      if (seen.has(key)) continue
      seen.add(key)
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      adj[u].push({ to: v, len, hw: road.halfWidth }); adj[v].push({ to: u, len, hw: road.halfWidth })
      edges.push({ u, v, hw: road.halfWidth })
      const dx = b.x - a.x, dy = b.y - a.y
      const t = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy || 1)))
      const d = Math.hypot(a.x + dx * t, a.y + dy * t)
      if (d < best.d) best = { d, u, v, t }
    }
  }
  if (best.d > START_SNAP_M || best.u < 0) return null

  // Dijkstra from the snapped start point (virtual node linking the two ends of its segment).
  const n = pts.length
  const dist = new Array<number>(n).fill(Infinity)
  const lenUV = Math.hypot(pts[best.v].x - pts[best.u].x, pts[best.v].y - pts[best.u].y)
  dist[best.u] = best.t * lenUV + best.d
  dist[best.v] = (1 - best.t) * lenUV + best.d
  const queue: number[] = [best.u, best.v]
  while (queue.length) {
    queue.sort((p, q) => dist[p] - dist[q])
    const u = queue.shift()!
    if (dist[u] > budget) continue
    for (const e of adj[u]) {
      const nd = dist[u] + e.len
      if (nd < dist[e.to] && nd <= budget + e.len) { dist[e.to] = nd; queue.push(e.to) }
    }
  }
  const startOffset = best.d
  return BANDS.map((band) => {
    const reach = REACH[band] * budget
    const pieces: { a: P; b: P; hw: number }[] = []
    const lerp = (p: P, q: P, t: number): P => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
    for (const e of edges) {
      const A = pts[e.u], B = pts[e.v]
      const len = Math.hypot(B.x - A.x, B.y - A.y) || 1
      const cu = Math.max(0, Math.min(len, reach - (dist[e.u] - 0)))
      const cv = Math.max(0, Math.min(len, reach - (dist[e.v] - 0)))
      if (!Number.isFinite(dist[e.u]) && !Number.isFinite(dist[e.v])) continue
      if (cu + cv >= len) pieces.push({ a: A, b: B, hw: e.hw })
      else {
        if (cu > 0) pieces.push({ a: A, b: lerp(A, B, cu / len), hw: e.hw })
        if (cv > 0) pieces.push({ a: B, b: lerp(B, A, cv / len), hw: e.hw })
      }
    }
    void startOffset
    return { band, pieces }
  })
}

const union = (polys: Ring[][]): MultiPoly => {
  if (polys.length === 0) return []
  try { return polygonClipping.union(polys[0] as never, ...(polys.slice(1) as never[])) as unknown as MultiPoly } catch { return [polys[0]] }
}

/** Returns the three nested bands in longitude/latitude, or null when the pattern needs streets and none are near. */
export function simulateImpact(input: ImpactInput, roads: RoadLine[]): ImpactBands | null {
  const { lng, lat, radius: R, pattern } = input
  const kx = mPerDegLng(lat)
  const back = (mp: MultiPoly): MultiPoly => mp.map((poly) => poly.map((ring) => ring.map(([x, y]): [number, number] => [lng + x / kx, lat + y / M_PER_DEG_LAT])))
  const h = hash(input.id)
  const wobble = { a: 0.22, p1: h * 6.28, p2: hash(input.id + 'b') * 6.28 }
  const out: Partial<ImpactBands> = {}

  if (pattern === 'blob') {
    for (const band of BANDS) out[band] = back([poly(ellipse(0, 0, R * REACH[band] * 1.0 + R * 0.15, R * REACH[band] * 1.0 + R * 0.15, 0, wobble))])
    return out as ImpactBands
  }
  if (pattern === 'plume') {
    const bearing = (WIND_BEARING_DEG * Math.PI) / 180 // compass: 0 = north, clockwise
    const dx = Math.sin(bearing), dy = Math.cos(bearing)
    const rot = Math.atan2(dy, dx)
    for (const band of BANDS) {
      const s = REACH[band]
      const major = R * (0.6 + 2.4 * s), minor = R * (0.35 + 0.55 * s)
      out[band] = back([poly(ellipse(dx * major * 0.75, dy * major * 0.75, major, minor, rot, { ...wobble, a: 0.12 }))])
    }
    return out as ImpactBands
  }

  const budget = pattern === 'flood_spread' ? R * 1.5 : pattern === 'road_corridor' ? R : R * 1.8
  const spread = roadReach(roads, lng, lat, budget)
  if (!spread) return null
  const scale = pattern === 'flood_spread' ? 1.6 : pattern === 'road_corridor' ? 0.7 : 1
  const blob = pattern === 'flood_spread' ? [0.45, 0.7, 0.95] : [0.22, 0.34, 0.5]
  for (const { band, pieces } of spread) {
    const w = WIDTH[band] * scale
    const polys = pieces.map((p) => capsule(p.a, p.b, Math.max(4, p.hw) * w, Math.max(4, p.hw) * w * 0.8))
    const i = band === 'core' ? 0 : band === 'mid' ? 1 : 2
    polys.push(poly(ellipse(0, 0, R * blob[i], R * blob[i], 0, { ...wobble, a: 0.12 })))
    out[band] = back(union(polys))
  }
  return out as ImpactBands
}
