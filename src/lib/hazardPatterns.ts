/** Size of one pattern tile in canvas pixels (drawn at 2x, so 24 CSS pixels). */
const T = 48

type Draw = (c: CanvasRenderingContext2D) => void

const line = (c: CanvasRenderingContext2D, pts: [number, number][]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke() }
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill() }
const ring = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke() }

/** Minimal line graphics, one per hazard type. Each tile repeats without a visible seam. */
const DRAW: Record<string, Draw> = {
  // Gentle waves
  drainage: (c) => { for (const y of [12, 36]) { c.beginPath(); for (let x = 0; x <= T; x += 2) { const yy = y + Math.sin((x / 24) * Math.PI * 2) * 4; if (x) c.lineTo(x, yy); else c.moveTo(x, yy) } c.stroke() } },
  // Ripples
  flooding: (c) => { ring(c, 24, 24, 6); ring(c, 24, 24, 15); },
  // Grass blades
  grass: (c) => { for (const [x, y] of [[12, 40], [36, 20]]) { line(c, [[x, y], [x - 3, y - 12]]); line(c, [[x, y], [x + 4, y - 14]]); line(c, [[x, y], [x + 9, y - 8]]) } },
  // Scattered bits
  dumping: (c) => { c.strokeRect(8, 8, 8, 8); line(c, [[30, 40], [38, 40], [34, 33], [30, 40]]); dot(c, 38, 12, 3); dot(c, 10, 34, 2.5) },
  // Canopies
  tree: (c) => { dot(c, 12, 12, 5); ring(c, 36, 34, 8); dot(c, 36, 34, 2) },
  // Sparkles
  streetlight: (c) => { line(c, [[24, 12], [24, 36]]); line(c, [[12, 24], [36, 24]]); dot(c, 6, 6, 2); dot(c, 42, 42, 2); dot(c, 42, 6, 2); dot(c, 6, 42, 2) },
  // Target
  manhole: (c) => { ring(c, 24, 24, 5); ring(c, 24, 24, 13); dot(c, 24, 24, 1.8) },
  // Rising chevrons
  burning: (c) => { for (const dy of [-24, 24]) { line(c, [[8, 34 + dy], [16, 24 + dy], [24, 34 + dy]]); line(c, [[24, 22 + dy], [32, 12 + dy], [40, 22 + dy]]) } },
  // Road markings
  road: (c) => { c.setLineDash([9, 9]); for (const o of [-24, 0, 24]) line(c, [[-6, 54 + o], [54, -6 + o]]); c.setLineDash([]) },
  // Zigzag wires
  poles: (c) => { for (const y of [0, 24]) line(c, [[0, y + 18], [12, y + 6], [24, y + 18], [36, y + 6], [48, y + 18]]) },
  // Dots
  generic: (c) => { for (const x of [8, 24, 40]) for (const y of [8, 24, 40]) dot(c, x, y, 2) },
}

const urls = new Map<string, string>()

/** A tile of the hazard's line graphic as a data URL, drawn in `color` (used for the recent-report chip background). */
export function patternUrl(slug: string, color: string): string {
  const key = `${slug}|${color}`
  const hit = urls.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = T; canvas.height = T
  const c = canvas.getContext('2d')
  if (!c) return ''
  c.strokeStyle = color; c.fillStyle = color
  c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'
  ;(DRAW[slug] ?? DRAW.generic)(c)
  const url = canvas.toDataURL('image/png')
  urls.set(key, url)
  return url
}
