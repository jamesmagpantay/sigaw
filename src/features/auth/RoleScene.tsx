import type { CSSProperties, ReactNode } from 'react'
import type { Role } from '@/types'

/** Small looping scenes shown inside the chosen role's card. Flat shapes and colors from the sign-in panel; motion lives in index.css (.scene-*). */

const LIME = 'var(--color-signal)'
const MINT = 'var(--color-brand-600)'
const DARK = 'var(--color-brand-800)'
const vars = (v: Record<`--${string}`, string | number>) => v as CSSProperties

/** The same pin as ContourArt, with its tip at 0,0. */
const Pin = ({ fill }: { fill: string }) => (
  <g transform="scale(.82) translate(0 -20)">
    <path d="M0 20c-9-12-14-18-14-26a14 14 0 0 1 28 0c0 8-5 14-14 26Z" fill={fill} stroke={DARK} strokeWidth="1.4" /><circle cy="-6" r="5" fill={DARK} />
  </g>
)

// ---- Citizen: pins drop onto the map and bounce.
const DROPS = [[92, 62, LIME, 0.15], [182, 50, MINT, 0.75], [272, 64, LIME, 1.2], [358, 52, MINT, 1.8]] as const
const Pins = () => DROPS.map(([x, y, fill, wait]) => (
  <g key={x} transform={`translate(${x} ${y})`} style={vars({ '--wait': `${wait}s` })}>
    <ellipse className="scene-ring" rx="16" ry="5" fill="none" stroke={fill} strokeWidth="1.5" />
    <ellipse className="scene-shade" rx="7" ry="2.2" fill="#000" opacity=".28" />
    <g className="scene-drop"><Pin fill={fill} /></g>
  </g>
))

// ---- Worker: tools drift past.
const TOOLS: ReactNode[] = [
  // Hard hat
  <g key="hat"><path d="M-15 6a15 15 0 0 1 30 0Z" fill={LIME} stroke={DARK} strokeWidth="1.3" /><rect x="-3.5" y="-12" width="7" height="14" rx="3" fill={LIME} stroke={DARK} strokeWidth="1.5" /><rect x="-19" y="5" width="38" height="5.5" rx="2.75" fill={LIME} stroke={DARK} strokeWidth="1.3" /></g>,
  // Shovel
  <g key="shovel" transform="rotate(38)"><rect x="-1.8" y="-17" width="3.6" height="24" rx="1.5" fill={MINT} /><rect x="-6" y="-21" width="12" height="4.6" rx="2.3" fill={MINT} /><path d="M-7.5 5h15v7c0 5-4 8-7.5 10-3.5-2-7.5-5-7.5-10Z" fill={LIME} stroke={DARK} strokeWidth="1.3" /></g>,
  // Traffic cone
  <g key="cone"><path d="M-3.5-17h7L11 13h-22Z" fill={LIME} stroke={DARK} strokeWidth="1.3" /><path d="M-5.8-8h11.6l1.8 7h-15.2Z" fill={DARK} /><rect x="-16" y="12" width="32" height="5" rx="2.5" fill={LIME} stroke={DARK} strokeWidth="1.3" /></g>,
  // Wrench
  <g key="wrench" transform="scale(1.45) translate(-12 -12)"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94Z" fill={MINT} /></g>,
  // Broom
  <g key="broom" transform="rotate(-32)"><rect x="-1.7" y="-22" width="3.4" height="26" rx="1.5" fill={MINT} /><path d="M-5 3H5l5 17h-20Z" fill={LIME} stroke={DARK} strokeWidth="1.3" /><path d="M-3 10l-1.5 9M0 10v9M3 10l1.5 9" stroke={DARK} strokeWidth="1.3" strokeLinecap="round" /></g>,
]
const Tools = () => TOOLS.map((tool, i) => (
  <g key={i} className="scene-pass" style={vars({ '--i': i })}>
    <g transform="translate(0 38)"><g className="scene-sway">{tool}</g></g>
  </g>
))

// ---- LGU: a magnifier goes from report to report, and the one under the glass lights up.
const FOUND = [[110, 56], [224, 46], [338, 60]] as const
const Search = () => (
  <>
    {FOUND.map(([x, y], i) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <ellipse rx="7" ry="2.2" fill="#000" opacity=".28" />
        <g opacity=".5"><Pin fill={MINT} /></g>
        <g className="scene-found" style={vars({ '--i': i })}><Pin fill={LIME} /></g>
      </g>
    ))}
    <g className="scene-search">
      <path d="M15.5 15.5 27 27" stroke={DARK} strokeWidth="6.5" strokeLinecap="round" />
      <circle r="21" fill="#fff" fillOpacity=".55" stroke={DARK} strokeWidth="3.5" />
      <path d="M-13-5a14 14 0 0 1 8-8" fill="none" stroke={DARK} strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  </>
)

const SCENE: Record<Role, () => ReactNode> = { citizen: Pins, worker: Tools, admin: Search }

export function RoleScene({ role, playing }: { role: Role; playing: boolean }) {
  const Scene = SCENE[role]
  return (
    <span data-playing={playing} className="role-scene relative block h-20 overflow-hidden rounded-md border border-line bg-surface" aria-hidden="true">
      <svg viewBox="0 0 448 80" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full"><Scene /></svg>
    </span>
  )
}
