import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { AREAS, routeToArea } from '@/data/areas'
import { useSession } from '@/store/session'
import { AdminPanel, BASE_ROWS, Phone, type Row } from './Parts'

// Authored map of the demo zones. The SVG spans the same bounds as AREAS, so the routing below is the app's real routing.
const W = 640
const H = 520
const [SOUTH, WEST, NORTH, EAST] = [14.5935, 121.0045, 14.6115, 121.0285]
const toLatLng = (x: number, y: number) => ({ lat: NORTH - (y / H) * (NORTH - SOUTH), lng: WEST + (x / W) * (EAST - WEST) })

const PIN = 'M0 20c-9-12-14-18-14-26a14 14 0 0 1 28 0c0 8-5 14-14 26Z'

export const ZONES = [
  { id: 'Pureza and Magsaysay', x: 0, y: 0, label: [18, 30] },
  { id: 'Aurora and Teresa', x: 320, y: 0, label: [338, 30] },
  { id: 'Old Sta. Mesa', x: 0, y: 260, label: [18, 284] },
  { id: 'PUP and V. Mapa', x: 320, y: 260, label: [338, 284] },
] as const

const SEEDED: ReadonlyArray<{ x: number; y: number; open: boolean }> = [
  { x: 118, y: 96, open: true }, { x: 244, y: 188, open: false }, { x: 452, y: 82, open: true }, { x: 548, y: 214, open: false },
  { x: 92, y: 372, open: true }, { x: 232, y: 436, open: true }, { x: 402, y: 330, open: false }, { x: 506, y: 408, open: true },
]

const HAZARDS = [
  { cat: 'Clogged drainage', photo: '/hazards/drainage-1.jpg', alt: 'Drain choked with debris' },
  { cat: 'Flooding', photo: '/hazards/flooding-1.jpg', alt: 'Flooded street' },
  { cat: 'Open manhole', photo: '/hazards/manhole-1.jpg', alt: 'Uncovered manhole in the road' },
  { cat: 'Road damage', photo: '/hazards/road-1.jpg', alt: 'Broken road surface' },
  { cat: 'Illegal dumping', photo: '/hazards/dumping-1.jpg', alt: 'Garbage dumped on the roadside' },
]
const CATS = HAZARDS.map((h) => h.cat)
const V = [58, 132, 204, 276, 356, 428, 500, 574]
const HZ = [44, 112, 184, 256, 322, 392, 456]

/** The authored street map of the four demo zones; `active` tints one zone. */
export function MapBase({ active, labels = true }: { active?: string; labels?: boolean }) {
  return (
    <>
            <rect width={W} height={H} fill="var(--color-ground)" />
            <g fill="var(--color-sunken)">
              {V.slice(0, -1).flatMap((x, i) => HZ.slice(0, -1).map((y, j) => (
                <rect key={`${i}-${j}`} x={x + 5} y={y + 5} width={V[i + 1] - x - 10} height={HZ[j + 1] - y - 10} rx="3" />
              )))}
            </g>
            <rect x="357" y="113" width="66" height="66" rx="6" fill="var(--color-brand-100)" />
            <g stroke="var(--color-surface)" strokeWidth="7" strokeLinecap="round">
              {V.map((x) => <path key={x} d={`M${x} 0V${H}`} />)}
              {HZ.map((y) => <path key={y} d={`M0 ${y}H${W}`} />)}
            </g>
            <path d="M-10 470 C 180 400 300 230 660 90" fill="none" stroke="var(--color-surface)" strokeWidth="16" strokeLinecap="round" />
            <path d="M-10 470 C 180 400 300 230 660 90" fill="none" stroke="var(--color-line)" strokeWidth="1" strokeDasharray="2 10" />
            <path d="M-10 330 C 140 310 330 340 660 250" fill="none" stroke="var(--color-line-strong)" strokeWidth="2" strokeDasharray="8 6" />
            <path d="M-10 505 C 120 480 220 520 340 506 C 460 492 560 520 660 496 V 530 H -10Z" fill="var(--color-brand-100)" />
            <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke="var(--color-brand-600)" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="5 5" />
            {active && ZONES.filter((z) => z.id === active).map((z) => (
              <rect key={z.id} x={z.x} y={z.y} width="320" height="260" fill="var(--color-brand-600)" fillOpacity="0.09" />
            ))}
            {labels && <g fontFamily="var(--font-sans)" fontSize="13" fontWeight="600" fill="var(--color-brand-700)">
              {ZONES.map((z) => <text key={z.id} x={z.label[0]} y={z.label[1]}>{z.id}</text>)}
            </g>}
            <g fontFamily="var(--font-sans)" fontSize="11" fill="var(--color-ink-3)">
              <text x="44" y="498">Pasig River</text>
              <text transform="rotate(-27 410 232)" x="392" y="228">R. Magsaysay Blvd</text>
            </g>

    </>
  )
}

export function HeroStage() {
  const user = useSession((s) => s.user)
  const wrap = useRef<HTMLDivElement>(null)
  const [pin, setPin] = useState<{ x: number; y: number; n: number } | null>(null)
  const [cat, setCat] = useState(CATS[0])
  const hazard = HAZARDS.find((h) => h.cat === cat) ?? HAZARDS[0]

  const geo = pin ? toLatLng(pin.x, pin.y) : null
  const area = useMemo(() => (geo ? AREAS.find((a) => a.area_id === routeToArea(geo.lat, geo.lng)) ?? null : null), [geo])
  const coords = geo ? `${geo.lat.toFixed(4)}° N, ${geo.lng.toFixed(4)}° E` : undefined

  function drop(e: React.MouseEvent<HTMLButtonElement>, zone: (typeof ZONES)[number]) {
    const box = wrap.current!.getBoundingClientRect()
    const keyboard = e.detail === 0 // no pointer position: use the middle of the zone
    const x = keyboard ? zone.x + 160 : ((e.clientX - box.left) / box.width) * W
    const y = keyboard ? zone.y + 130 : ((e.clientY - box.top) / box.height) * H
    setPin((p) => ({ x, y, n: (p?.n ?? 0) + 1 }))
    setCat((c) => HAZARDS[(HAZARDS.findIndex((h) => h.cat === c) + (pin ? 1 : 0) + HAZARDS.length) % HAZARDS.length].cat) // each new pin shows the next hazard
  }

  const rows: Row[] = pin && area
    ? [{ id: `new-${pin.n}`, cat, area: area.area_name, status: 'pending', when: 'just now', fresh: true }, ...BASE_ROWS.slice(0, 3)]
    : BASE_ROWS
  const reportHref = user ? '/citizen/report/new' : '/login?next=/citizen/report/new'

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)_20rem] lg:gap-8">
      <div className="order-2 flex justify-center lg:order-1 lg:block" aria-live="polite">
        <Phone view={pin && area ? 'report' : 'idle'} area={area?.area_name} coords={coords} category={cat} photo={hazard.photo} photoAlt={hazard.alt} categories={CATS} onCategory={setCat} />
      </div>

      <div className="order-1 overflow-hidden rounded-xl border border-white/15 bg-ground shadow-[0_40px_70px_-28px_rgb(0_0_0/0.6)] lg:order-2">
        <div ref={wrap} className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Map of four demo zones in Sta. Mesa, Manila with sample hazard pins">
            <MapBase active={area?.area_name} />

            {SEEDED.map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y - 20})`}>
                <g className="pin-drop" style={{ animationDelay: `${0.6 + i * 0.11}s` }}>
                                    <path d={PIN} transform="scale(.8) translate(0 -2)" fill={p.open ? 'var(--color-signal)' : 'var(--color-brand-600)'} stroke={p.open ? 'var(--color-brand-800)' : 'none'} strokeWidth="1.6" />
                  <circle cx="0" cy="-5" r="4" fill={p.open ? 'var(--color-brand-800)' : 'var(--color-ground)'} />
                </g>
              </g>
            ))}

            {pin && (
              <g key={pin.n} transform={`translate(${pin.x} ${pin.y - 20})`}>
                {[0, 0.35, 0.7].map((d, i) => (
                  <circle key={i} className="pin-ripple" cx="0" cy="20" r="12" fill="none" stroke="var(--color-brand-600)" strokeWidth={2.5 - i * 0.5} style={{ animationDelay: `${d}s` }} />
                ))}
                <g className="pin-drop-user">
                  <ellipse cx="0" cy="20" rx="9" ry="3" fill="var(--color-ink)" opacity="0.2" />
                  <path d={PIN} transform="scale(1.35) translate(0 -3)" fill="var(--color-signal)" stroke="var(--color-brand-800)" strokeWidth="2.4" />
                  <circle cx="0" cy="-8" r="6" fill="var(--color-brand-800)" />
                </g>
              </g>
            )}
          </svg>

          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
            {ZONES.map((z) => (
              <button key={z.id} type="button" onClick={(e) => drop(e, z)} aria-label={`Drop a pin in ${z.id}`}
                className="cursor-crosshair rounded-none outline-offset-[-4px] focus-visible:bg-brand-600/10" />
            ))}
          </div>

          {!pin && (
            <p className="pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-pop">
              Tap the map to drop a pin
            </p>
          )}
        </div>
      </div>

      <div className="order-3 space-y-4">
        <AdminPanel rows={rows} />
        {pin && area && (
          <Link to={reportHref} className="inline-flex h-11 items-center gap-2 rounded-md bg-signal px-5 text-sm font-semibold text-ink transition-colors hover:bg-signal-hover">
            File this report
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  )
}
