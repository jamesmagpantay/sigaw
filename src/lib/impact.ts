import type { SeverityTier } from '@/types'

/**
 * Community-driven impact footprint.
 * The hazard starts as a small patch. Every neighbor who adds to the report from somewhere else shares where they
 * are, and the impact stretches from the hazard to that spot, following the streets between them when the street map
 * is loaded (a straight line otherwise). More reporters mean more arms and a denser core.
 *
 * The footprint is a list of weighted points. The map draws them as a smooth heat surface, so there are no outlines.
 * `t` (0 at the hazard, 1 at the far end of an arm) lets the map reveal the spread outward from the hazard.
 */
export interface HeatPoint { lng: number; lat: number; w: number; t: number }
export interface RoadLine { coords: [number, number][] }
export interface HazardInput { id: string; lng: number; lat: number; tier: SeverityTier; reach: { lng: number; lat: number }[] }

const ORIGIN = { lng: 121.0, lat: 14.6 }
const KX = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180)
const KY = 110_540
interface P { x: number; y: number }
const toM = (lng: number, lat: number): P => ({ x: (lng - ORIGIN.lng) * KX, y: (lat - ORIGIN.lat) * KY })
const toLL = (p: P): { lng: number; lat: number } => ({ lng: ORIGIN.lng + p.x / KX, lat: ORIGIN.lat + p.y / KY })
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)

const TIER_WEIGHT: Record<SeverityTier, number> = { 1: 0.8, 2: 1, 3: 1.25 }
const SNAP_M = 45
const MAX_ARMS = 10

function seeded(id: string): () => number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10_000) / 10_000 }
}

/** Streets as a graph, so a route between two points can follow them. Build once, reuse for every hazard in view. */
export class RoadGraph {
  private pts: P[] = []
  private adj: [number, number][][] = []
  private buckets = new Map<string, number[]>()
  readonly size: number

  constructor(roads: RoadLine[]) {
    const ids = new Map<string, number>()
    const node = (p: P) => {
      const k = `${Math.round(p.x)},${Math.round(p.y)}`
      let i = ids.get(k)
      if (i === undefined) {
        i = this.pts.length; ids.set(k, i); this.pts.push(p); this.adj.push([])
        const bk = `${Math.floor(p.x / 50)},${Math.floor(p.y / 50)}`
        const b = this.buckets.get(bk)
        if (b) b.push(i); else this.buckets.set(bk, [i])
      }
      return i
    }
    for (const road of roads) {
      let prev = -1
      for (const c of road.coords) {
        const cur = node(toM(c[0], c[1]))
        if (prev >= 0 && prev !== cur) {
          const len = dist(this.pts[prev], this.pts[cur])
          this.adj[prev].push([cur, len]); this.adj[cur].push([prev, len])
        }
        prev = cur
      }
    }
    this.size = this.pts.length
  }

  private nearest(p: P): number {
    let best = -1, bd = SNAP_M
    const bx = Math.floor(p.x / 50), by = Math.floor(p.y / 50)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const i of this.buckets.get(`${bx + dx},${by + dy}`) ?? []) {
        const d = dist(p, this.pts[i])
        if (d < bd) { bd = d; best = i }
      }
    }
    return best
  }

  /** Street route from a to b in meters, or null when either end is far from a street or the detour is too long. */
  route(a: P, b: P): P[] | null {
    const s = this.nearest(a), g = this.nearest(b)
    if (s < 0 || g < 0) return null
    const limit = dist(a, b) * 1.7 + 40
    const d = new Map<number, number>([[s, 0]])
    const from = new Map<number, number>()
    const heap: [number, number][] = [[0, s]]
    const push = (e: [number, number]) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = (): [number, number] => {
      const top = heap[0], last = heap.pop()!
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } }
      return top
    }
    while (heap.length) {
      const [du, u] = pop()
      if (du > (d.get(u) ?? Infinity)) continue
      if (u === g) break
      if (du > limit) return null
      for (const [v, len] of this.adj[u]) {
        const nd = du + len
        if (nd < (d.get(v) ?? Infinity)) { d.set(v, nd); from.set(v, u); push([nd, v]) }
      }
    }
    if (!d.has(g) || (d.get(g) ?? Infinity) > limit) return null
    const path: P[] = []
    for (let u: number | undefined = g; u !== undefined; u = from.get(u)) path.push(this.pts[u])
    return [a, ...path.reverse(), b]
  }
}

/** Points every `step` meters along a polyline, each with its fraction (0..1) of the total length. */
function resample(poly: P[], step: number): { p: P; s: number }[] {
  const total = poly.reduce((n, p, i) => (i ? n + dist(poly[i - 1], p) : 0), 0) || 1
  const out: { p: P; s: number }[] = []
  let walked = 0, next = step
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i], len = dist(a, b)
    while (next <= walked + len) {
      const f = (next - walked) / (len || 1)
      out.push({ p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, s: next / total })
      next += step
    }
    walked += len
  }
  return out
}

/** Builds the weighted points for one hazard and the reporters it reached. */
export function buildFootprint(h: HazardInput, graph: RoadGraph | null): HeatPoint[] {
  const tw = TIER_WEIGHT[h.tier]
  const rnd = seeded(h.id)
  const origin = toM(h.lng, h.lat)
  const out: HeatPoint[] = []
  const add = (p: P, w: number, t: number) => out.push({ ...toLL(p), w, t })

  // The hazard itself: a dense center with a few uneven lobes so it does not look like a perfect circle.
  add(origin, 1.7 * tw, 0)
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + rnd() * 0.9, r = 12 + rnd() * 14
    add({ x: origin.x + Math.cos(ang) * r, y: origin.y + Math.sin(ang) * r }, 0.8 * tw, 0.04)
  }

  // One arm per distinct reporter location, nearest first.
  const targets = h.reach.map((r) => toM(r.lng, r.lat)).filter((p) => dist(p, origin) >= 8)
    .sort((a, b) => dist(a, origin) - dist(b, origin))
  const kept: P[] = []
  for (const t of targets) if (kept.length < MAX_ARMS && kept.every((k) => dist(k, t) >= 18)) kept.push(t)

  for (const end of kept) {
    const route = graph?.route(origin, end) ?? [origin, end]
    const len = route.reduce((n, p, i) => (i ? n + dist(route[i - 1], p) : 0), 0)
    for (const { p, s } of resample(route, Math.max(8, len / 60))) add(p, tw * (1.0 - 0.45 * s), 0.08 + 0.9 * s)
    add(end, 0.85 * tw, 1)
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + rnd(), r = 8
      add({ x: end.x + Math.cos(ang) * r, y: end.y + Math.sin(ang) * r }, 0.4 * tw, 1)
    }
  }
  return out
}
