import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin } from 'lucide-react'
import { AREAS, routeToArea } from '@/data/areas'
import { cn } from '@/lib/cn'
import { useSession } from '@/store/session'

// Authored map of the demo zones. The SVG spans the same bounds as AREAS, so the routing below is the app's real routing.
const W = 640
const H = 520
const [SOUTH, WEST, NORTH, EAST] = [14.5935, 121.0045, 14.6115, 121.0285]
const toLatLng = (x: number, y: number) => ({
  lat: NORTH - (y / H) * (NORTH - SOUTH),
  lng: WEST + (x / W) * (EAST - WEST),
})

const PIN = 'M0 20c-9-12-14-18-14-26a14 14 0 0 1 28 0c0 8-5 14-14 26Z'

const ZONES = [
  { id: 'Pureza and Magsaysay', x: 0, y: 0, label: [18, 30] },
  { id: 'Aurora and Teresa', x: 320, y: 0, label: [338, 30] },
  { id: 'Old Sta. Mesa', x: 0, y: 260, label: [18, 284] },
  { id: 'PUP and V. Mapa', x: 320, y: 260, label: [338, 284] },
] as const

const SEEDED: ReadonlyArray<{ x: number; y: number; open: boolean }> = [
  { x: 118, y: 96, open: true },
  { x: 244, y: 188, open: false },
  { x: 452, y: 82, open: true },
  { x: 548, y: 214, open: false },
  { x: 92, y: 372, open: true },
  { x: 232, y: 436, open: true },
  { x: 402, y: 330, open: false },
  { x: 506, y: 408, open: true },
]

const QUICK_CATEGORIES = ['Clogged drainage', 'Flooding', 'Open manhole', 'Illegal dumping']

/** Street grid, drawn once: blocks are what is left between the roads. */
function useStreets() {
  return useMemo(() => {
    const v = [58, 132, 204, 276, 356, 428, 500, 574]
    const h = [44, 112, 184, 256, 322, 392, 456]
    return { v, h }
  }, [])
}

export function HeroMap() {
  const { v, h } = useStreets()
  const user = useSession((s) => s.user)
  const wrap = useRef<HTMLDivElement>(null)
  const [pin, setPin] = useState<{ x: number; y: number; n: number } | null>(null)
  const [cat, setCat] = useState(QUICK_CATEGORIES[0])

  const area = pin ? AREAS.find((a) => a.area_id === routeToArea(toLatLng(pin.x, pin.y).lat, toLatLng(pin.x, pin.y).lng)) : null
  const geo = pin ? toLatLng(pin.x, pin.y) : null

  function drop(e: React.MouseEvent<HTMLButtonElement>, zone: (typeof ZONES)[number]) {
    const box = wrap.current!.getBoundingClientRect()
    // Keyboard activation reports no pointer position: use the middle of the zone.
    const keyboard = e.detail === 0
    const x = keyboard ? zone.x + 160 : ((e.clientX - box.left) / box.width) * W
    const y = keyboard ? zone.y + 130 : ((e.clientY - box.top) / box.height) * H
    setPin((p) => ({ x, y, n: (p?.n ?? 0) + 1 }))
  }

  const reportHref = user ? '/citizen/report/new' : '/login?next=/citizen/report/new'

  return (
    <div className="overflow-hidden rounded-xl border border-white/15 bg-ground text-ink shadow-[0_30px_60px_-24px_rgb(0_0_0/0.55)]">
      <div ref={wrap} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Map of four demo zones in Sta. Mesa, Manila with sample hazard pins">
          <rect width={W} height={H} fill="var(--color-ground)" />
          {/* Blocks */}
          <g fill="var(--color-sunken)">
            {v.slice(0, -1).flatMap((x, i) =>
              h.slice(0, -1).map((y, j) => (
                <rect key={`${i}-${j}`} x={x + 5} y={y + 5} width={v[i + 1] - x - 10} height={h[j + 1] - y - 10} rx="3" />
              )),
            )}
          </g>
          {/* Park */}
          <rect x="357" y="113" width="66" height="66" rx="6" fill="var(--color-brand-100)" />
          {/* Roads */}
          <g stroke="var(--color-surface)" strokeWidth="7" strokeLinecap="round">
            {v.map((x) => <path key={x} d={`M${x} 0V${H}`} />)}
            {h.map((y) => <path key={y} d={`M0 ${y}H${W}`} />)}
          </g>
          {/* Boulevard and rail line cut across the grid */}
          <path d="M-10 470 C 180 400 300 230 660 90" fill="none" stroke="var(--color-surface)" strokeWidth="16" strokeLinecap="round" />
          <path d="M-10 470 C 180 400 300 230 660 90" fill="none" stroke="var(--color-line)" strokeWidth="1" strokeDasharray="2 10" />
          <path d="M-10 330 C 140 310 330 340 660 250" fill="none" stroke="var(--color-line-strong)" strokeWidth="2" strokeDasharray="8 6" />
          {/* River */}
          <path d="M-10 505 C 120 480 220 520 340 506 C 460 492 560 520 660 496 V 530 H -10Z" fill="var(--color-brand-100)" />

          {/* Zone seams */}
          <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke="var(--color-brand-600)" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="5 5" />
          {area && ZONES.filter((z) => z.id === area.area_name).map((z) => (
            <rect key={z.id} x={z.x} y={z.y} width="320" height="260" fill="var(--color-brand-600)" fillOpacity="0.08" />
          ))}
          <g fontFamily="var(--font-sans)" fontSize="13" fontWeight="600" fill="var(--color-brand-700)">
            {ZONES.map((z) => <text key={z.id} x={z.label[0]} y={z.label[1]}>{z.id}</text>)}
          </g>
          <g fontFamily="var(--font-sans)" fontSize="11" fill="var(--color-ink-3)">
            <text x="44" y="498">Pasig River</text>
            <text transform="rotate(-27 410 232)" x="392" y="228">R. Magsaysay Blvd</text>
          </g>

          {/* Sample reports, dropped in once on load */}
          {SEEDED.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y - 20})`}>
              <g className="pin-drop" style={{ animationDelay: `${0.5 + i * 0.11}s` }}>
                {p.open && <circle className="pin-ripple" cx="0" cy="20" r="10" fill="none" stroke="var(--color-signal)" strokeWidth="2" style={{ animationDelay: `${1.6 + i * 0.4}s` }} />}
                <path d={PIN} transform="scale(.8) translate(0 -2)" fill={p.open ? 'var(--color-signal)' : 'var(--color-brand-600)'} />
                <circle cx="0" cy="-5" r="4" fill="var(--color-ground)" />
              </g>
            </g>
          ))}

          {/* The visitor's pin */}
          {pin && (
            <g key={pin.n} transform={`translate(${pin.x} ${pin.y - 20})`}>
              <circle className="pin-ripple" cx="0" cy="20" r="12" fill="none" stroke="var(--color-signal)" strokeWidth="2.5" />
              <circle className="pin-ripple" cx="0" cy="20" r="12" fill="none" stroke="var(--color-signal)" strokeWidth="2" style={{ animationDelay: '0.35s' }} />
              <circle className="pin-ripple" cx="0" cy="20" r="12" fill="none" stroke="var(--color-signal)" strokeWidth="1.5" style={{ animationDelay: '0.7s' }} />
              <g className="pin-drop-user">
                <ellipse cx="0" cy="20" rx="9" ry="3" fill="var(--color-ink)" opacity="0.2" />
                <path d={PIN} transform="scale(1.35) translate(0 -3)" fill="var(--color-signal)" stroke="var(--color-ground)" strokeWidth="2" />
                <circle cx="0" cy="-8" r="6" fill="var(--color-brand-800)" />
              </g>
            </g>
          )}
        </svg>

        {/* Four real buttons carry the click and the keyboard */}
        <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
          {ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={(e) => drop(e, z)}
              aria-label={`Drop a pin in ${z.id}`}
              className="cursor-crosshair rounded-none outline-offset-[-4px] focus-visible:bg-brand-600/10"
            />
          ))}
        </div>

        {!pin && (
          <p className="pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-pop motion-safe:animate-[nudge_2.4s_ease-in-out_infinite]">
            Tap the map to drop a pin
          </p>
        )}
      </div>

      <div className="border-t border-line bg-surface px-5 py-4" aria-live="polite">
        {!pin || !area || !geo ? (
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <MapPin className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
            Open pins (orange) are waiting for a crew. Green pins are resolved. Drop your own and see where it goes.
          </p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold leading-tight">
                Goes to the crew for {area.area_name}
              </p>
              <p className="tnum mt-0.5 text-sm text-ink-2">
                {geo.lat.toFixed(4)}° N, {geo.lng.toFixed(4)}° E, {area.lgu_name}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Hazard type">
                {QUICK_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={cat === c}
                    onClick={() => setCat(c)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                      cat === c ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong text-ink-2 hover:bg-sunken',
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <Link
              to={reportHref}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-signal-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9c3808]"
            >
              File this report
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
