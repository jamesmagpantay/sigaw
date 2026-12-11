import type { HazardDomain } from '@/lib/hazardZone'

/**
 * Simulated impact shape for one hazard: a single smooth outline around the hazard whose radius changes with direction.
 * Hazards that spread along streets (blocked roads, fallen poles, drains and floods) stretch along the nearby streets when
 * street data is loaded; ground hazards stay a soft, uneven patch. The size grows with the number of reports.
 */
export interface RoadLine { coords: [number, number][] }
export interface ShapeInput { id: string; lng: number; lat: number; radius: number; domain: HazardDomain }

const ORIGIN = { lng: 121.0, lat: 14.6 }
const KX = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180)
const KY = 110_540
interface P { x: number; y: number }
const toM = (lng: number, lat: number): P => ({ x: (lng - ORIGIN.lng) * KX, y: (lat - ORIGIN.lat) * KY })
const toLL = (p: P): { lng: number; lat: number } => ({ lng: ORIGIN.lng + p.x / KX, lat: ORIGIN.lat + p.y / KY })
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)

const SNAP_M = 45

function seeded(id: string): () => number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10_000) / 10_000 }
}

/** Streets as a graph, so impact can spread along them. Build once, reuse for every hazard in view. */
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

  /** Street nodes reachable from `a` within `limit` meters of travel, with their straight-line offset from `a`. */
  spread(a: P, limit: number): { x: number; y: number }[] {
    const s = this.nearest(a)
    if (s < 0) return []
    const d = new Map<number, number>([[s, 0]])
    const queue: number[] = [s]
    const out: { x: number; y: number }[] = []
    while (queue.length) {
      // Small graphs around one hazard, so a simple scan for the nearest unsettled node is fast enough.
      let bi = 0
      for (let i = 1; i < queue.length; i++) if ((d.get(queue[i]) ?? 0) < (d.get(queue[bi]) ?? 0)) bi = i
      const u = queue.splice(bi, 1)[0]
      const du = d.get(u) ?? 0
      out.push({ x: this.pts[u].x - a.x, y: this.pts[u].y - a.y })
      for (const [v, len] of this.adj[u]) {
        const nd = du + len
        if (nd > limit) {
          // The segment runs past the limit: the street still carries the impact up to it.
          const f = (limit - du) / (len || 1), pu = this.pts[u], pv = this.pts[v]
          out.push({ x: pu.x + (pv.x - pu.x) * f - a.x, y: pu.y + (pv.y - pu.y) * f - a.y })
        } else if (nd < (d.get(v) ?? Infinity)) { if (!d.has(v)) queue.push(v); d.set(v, nd) }
      }
    }
    return out
  }
}

export const BINS = 72

/** Radius (meters) of the shape in each of BINS directions. */
export function shapeRadii(h: ShapeInput, graph: RoadGraph | null): number[] {
  const rnd = seeded(h.id)
  const origin = toM(h.lng, h.lat)
  const base = h.radius * (h.domain === 'critical' ? 0.5 : h.domain === 'water' ? 0.62 : 0.8)
  const along = h.domain === 'critical' ? 1 : h.domain === 'water' ? 0.85 : 0.3
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28]
  const lobe = new Array<number>(BINS).fill(0)
  if (graph && along > 0) {
    for (const n of graph.spread(origin, h.radius * 1.6)) {
      const e = Math.hypot(n.x, n.y)
      if (e < 6) continue
      const bin = Math.round(((Math.atan2(n.y, n.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * BINS) % BINS
      lobe[bin] = Math.max(lobe[bin], e)
    }
  }
  const raw = Array.from({ length: BINS }, (_, i) => {
    const a = (i / BINS) * Math.PI * 2
    const wobble = 1 + 0.1 * Math.sin(2 * a + ph[0]) + 0.07 * Math.sin(3 * a + ph[1]) + 0.04 * Math.sin(5 * a + ph[2])
    const street = lobe[i] > 0 ? Math.min(h.radius * 1.6, lobe[i] + 6) : 0
    return Math.max(base * wobble, base * wobble + (street - base * wobble) * along)
  })
  // Smooth around the circle so lobes blend into the patch instead of forming spikes.
  let r = raw
  for (let pass = 0; pass < 4; pass++) r = r.map((v, i) => 0.25 * r[(i + BINS - 1) % BINS] + 0.5 * v + 0.25 * r[(i + 1) % BINS])
  return r
}

/** A closed ring (lng/lat) for the radii, scaled by `k` around the hazard. */
export function ringOf(h: ShapeInput, radii: number[], k: number): [number, number][] {
  const o = toM(h.lng, h.lat)
  const ring = radii.map((r, i) => {
    const a = (i / BINS) * Math.PI * 2
    const ll = toLL({ x: o.x + Math.cos(a) * r * k, y: o.y + Math.sin(a) * r * k })
    return [ll.lng, ll.lat] as [number, number]
  })
  ring.push(ring[0])
  return ring
}
