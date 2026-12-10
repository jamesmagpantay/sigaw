import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'

type Props = {
  before: { src: string; alt: string; label: string; position?: string }
  after: { src: string; alt: string; label: string; position?: string }
  /** Starting position, 0-100, as the share of the "before" photo that shows. */
  start?: number
  /** Sweep from the flooded side to `start` once, so the pane shows what it does. */
  intro?: boolean
  /** 0 to 1. Scroll progress that pulls the divider to the left, so the "after" photo takes over. */
  progress?: number
  eager?: boolean
  /** Where the round handle sits along the divider, in percent from the top. */
  handleAt?: number
  className?: string
  children?: ReactNode
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

/** A sliding before/after pane. A transparent range input on top gives mouse, touch and keyboard control. */
export function Compare({ before, after, start = 50, intro, progress = 0, eager, handleAt = 50, className, children }: Props) {
  const [v, setV] = useState(() => (intro && !reducedMotion() ? 88 : start))
  const touched = useRef(false)
  const [used, setUsed] = useState(false)
  const shown = v * (1 - progress)

  useEffect(() => {
    if (!intro) return
    if (reducedMotion()) return
    let raf = 0
    const t0 = performance.now()
    const from = 88
    const tick = (now: number) => {
      if (touched.current) return
      const p = Math.min(1, (now - t0 - 500) / 1900)
      setV(p <= 0 ? from : from + (start - from) * easeOutExpo(p))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [intro, start])

  return (
    <div className={cn('relative isolate select-none overflow-hidden bg-brand-800 focus-within:outline focus-within:outline-2 focus-within:-outline-offset-4 focus-within:outline-signal', className)}>
      <img
        src={after.src} alt={after.alt} width="1920" height="1446"
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async"
        className="absolute inset-0 size-full object-cover" style={{ objectPosition: after.position }}
      />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - shown}% 0 0)` }}>
        <img
          src={before.src} alt={before.alt} width="1920" height="1440"
          loading={eager ? 'eager' : 'lazy'} decoding="async"
          className="absolute inset-0 size-full object-cover" style={{ objectPosition: before.position }}
        />
      </div>

      <span className="pointer-events-none absolute left-4 top-24 z-10 rounded-md bg-ink/80 px-3 py-1.5 text-sm font-semibold text-white md:left-8">{before.label}</span>
      <span className="pointer-events-none absolute right-4 top-24 z-10 rounded-md bg-signal px-3 py-1.5 text-sm font-semibold text-ink md:right-8">{after.label}</span>

      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_0_1px_rgb(8_58_49/0.35)]" style={{ left: `${shown}%` }}>
        <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: `${handleAt}%`, opacity: 1 - Math.min(1, Math.max(0, (progress - 0.8) / 0.15)) }}>
          {!used && <span className="absolute inset-0 rounded-full bg-white/70 motion-safe:animate-ping" />}
          <span className="relative flex h-14 w-20 items-center justify-between rounded-full bg-white px-2.5 text-brand-700 shadow-pop">
            <ChevronLeft className="size-6" strokeWidth={2.5} aria-hidden="true" />
            <ChevronRight className="size-6" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <span className={cn('absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-ink shadow-pop transition-opacity duration-300', used || progress > 0.02 ? 'opacity-0' : 'opacity-100')}>
            Drag to compare
          </span>
        </span>
      </span>

      <input
        type="range" min={0} max={100} step={0.5} value={v}
        onChange={(e) => { touched.current = true; setUsed(true); setV(+e.target.value) }}
        onPointerDown={() => { touched.current = true; setUsed(true) }}
        aria-label={`Compare: ${before.label} and ${after.label}`}
        className="absolute inset-0 z-20 size-full cursor-ew-resize opacity-0"
      />
      {children}
    </div>
  )
}
