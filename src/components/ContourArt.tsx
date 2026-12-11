// Authored decoration: topographic contour lines with a few hazard pins, drawn as one SVG.
const rings = Array.from({ length: 11 }, (_, i) => {
  const r0 = 40 + i * 34
  const pts = Array.from({ length: 72 }, (_, k) => {
    const a = (k / 72) * Math.PI * 2
    const wob = 1 + 0.09 * Math.sin(a * 3 + i * 0.7) + 0.05 * Math.sin(a * 5 - i * 0.4)
    const r = r0 * wob
    return [300 + Math.cos(a) * r * 1.15, 300 + Math.sin(a) * r * 0.95] as const
  })
  return pts.map(([x, y], k) => `${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + 'Z'
})

const PINS: ReadonlyArray<readonly [number, number, string]> = [
  [450, 110, 'var(--color-signal)'], [170, 120, 'var(--color-brand-100)'],
  [420, 480, 'var(--color-brand-100)'], [215, 520, 'var(--color-signal)'],
]

export function ContourArt({ className, pins = true }: { className?: string; pins?: boolean }) {
  return (
    <svg viewBox="0 0 600 600" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        {rings.map((d, i) => <path key={i} d={d} opacity={0.14 + (i % 3) * 0.06} />)}
      </g>
      {pins && PINS.map(([x, y, fill], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cx="0" cy="22" rx="9" ry="3" fill="currentColor" opacity="0.18" />
          <path d="M0 20c-9-12-14-18-14-26a14 14 0 0 1 28 0c0 8-5 14-14 26Z" fill={fill} />
          <circle cx="0" cy="-6" r="5" fill="var(--color-brand-800)" />
        </g>
      ))}
    </svg>
  )
}
