import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { Logo, LogoMark } from '@/components/Logo'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { StatusBadge } from '@/components/StatusBadge'
import type { ReportStatus } from '@/types'
import { Compare } from './Compare'
import { HeroStage } from './HeroMap'
import { Rings } from './Parts'
import { Accountability, Alerts, DemoStrip, ForLgus, Gap } from './Sections'

const NAV = [
  { id: 'how', label: 'How it works' },
  { id: 'try', label: 'Try the map' },
  { id: 'lgu', label: 'For LGUs' },
  { id: 'demo', label: 'Demo' },
]
const NAV_IDS = NAV.map((n) => n.id)

/** Which section is under the middle of the viewport, so the nav can say where you are. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const seen = new Map<string, boolean>()
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting))
        setActive(ids.find((id) => seen.get(id)) ?? null)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el) })
    return () => io.disconnect()
  }, [ids])
  return active
}

function Nav({ reportHref }: { reportHref: string }) {
  const user = useSession((s) => s.user)
  const active = useActiveSection(NAV_IDS)
  return (
    <div className="fixed inset-x-0 top-0 z-40 bg-ground shadow-[0_1px_0_var(--color-line)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link to="/" aria-label="SIGAW home"><Logo tone="dark" /></Link>
        <nav aria-label="Page sections" className="hidden items-center gap-1 text-sm font-medium text-ink-2 lg:flex">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined}
              className={cn('rounded-md px-3 py-2 transition-colors hover:bg-sunken hover:text-ink', active === n.id && 'bg-brand-50 text-brand-700')}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link to={user ? ROLE_HOME[user.role] : '/login'}
            className="hidden h-10 items-center rounded-md border border-line-strong px-4 text-sm font-semibold text-ink transition-colors hover:bg-sunken sm:inline-flex">
            {user ? 'Open the app' : 'Sign in'}
          </Link>
          <Link to={reportHref} className="inline-flex h-10 items-center rounded-md bg-signal px-4 text-sm font-semibold text-ink ring-1 ring-inset ring-brand-800/25 transition-colors hover:bg-signal-hover">
            Report a hazard
          </Link>
        </div>
      </div>
    </div>
  )
}

const STEPS: { title: string; body: string; status: ReportStatus }[] = [
  { title: 'A neighbor reports it', body: 'Photo, pin and category.', status: 'pending' },
  { title: 'It reaches the right crew', body: 'The pin picks the area. An admin assigns a worker.', status: 'assigned' },
  { title: 'The worker acts', body: 'They fix it and log what they did.', status: 'in_progress' },
  { title: 'Proof closes it', body: 'A photo and the time go on record.', status: 'resolved' },
]
const STAGES = STEPS.length + 1

/** The pinned hero. The photo pane slides to "resolved" while the box walks through one report, start to finish. */
function Hero({ reportHref }: { reportHref: string }) {
  const wrap = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = wrap.current
        if (!el) return
        const travel = el.offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight
        setProgress(Math.min(1, Math.max(0, -el.getBoundingClientRect().top / travel)))
      })
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [])

  const stage = Math.min(STAGES - 1, Math.floor(progress * STAGES))
  const step = stage > 0 ? STEPS[stage - 1] : null

  return (
    <header ref={wrap} id="hero" className="relative mt-16 h-[calc(100svh+300svh)]">
      <span id="how" aria-hidden="true" className="absolute left-0 top-[16%] -mt-16" />
      <Compare
        intro eager start={54} handleAt={30} progress={progress}
        before={{ src: '/landing/hero-before.jpg', alt: 'A Manila street under knee-deep floodwater, with people wading past a school wall', label: 'Flooded street', position: '50% 60%' }}
        after={{ src: '/landing/hero-after.jpg', alt: 'A dry Old Sta. Mesa street with clear gutters and a crosswalk', label: 'Cleared street', position: '50% 60%' }}
        className="sticky top-16 h-[calc(100svh-4rem)] min-h-[34rem]"
      >
        <main id="main" tabIndex={-1} className="pointer-events-none absolute inset-0 z-30">
          {step && (
            <div
              key={stage} aria-live="polite"
              className="pointer-events-auto absolute inset-x-4 bottom-[11.5rem] bg-brand-800 p-5 text-brand-50 md:inset-x-auto md:bottom-36 md:left-[min(calc(var(--split)+1.5rem),calc(100%-19rem))] md:w-[17.5rem] motion-safe:animate-[fade-in_0.35s_ease-out]"
            >
              <StatusBadge status={step.status} />
              <h2 className="mt-2.5 text-xl font-bold leading-tight text-white">{step.title}</h2>
              <p className="mt-1 text-sm leading-snug text-brand-100">{step.body}</p>
            </div>
          )}

          <div className="pointer-events-auto absolute inset-x-0 bottom-0 bg-brand-800 text-white">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between md:gap-8 md:py-6">
              <h1 className="max-w-[24ch] text-balance text-xl font-bold leading-tight md:text-3xl">Report a hazard and see the proof it was fixed</h1>
              <Link to={reportHref} className="group inline-flex h-14 shrink-0 items-center justify-center gap-3 rounded-md bg-signal px-8 text-lg font-bold text-ink transition-colors hover:bg-signal-hover md:h-16 md:px-10 md:text-xl">
                Report a hazard
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1 md:size-6" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </main>
      </Compare>
    </header>
  )
}

/** The interactive map: drop a pin and watch it route to an area crew. */
function TryMap() {
  return (
    <section id="try" className="relative scroll-mt-16 bg-brand-800 text-brand-50">
      <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
        <div className="mb-14 md:mb-16">
          <h2 className="max-w-[18ch] text-balance text-[clamp(2.2rem,4.6vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.02em] text-white">Drop a pin and see who gets it</h2>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-brand-100">
            Tap any zone on the map. SIGAW finds the area the pin falls in and sends the report to that area&rsquo;s crew. These are sample zones for Sta.&nbsp;Mesa, Manila, and nothing is saved.
          </p>
        </div>
        <HeroStage />
      </div>
    </section>
  )
}

/** Flips to true the first time the element scrolls into view, so a one-off animation plays when it can be seen. */
function useSeenOnce<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (seen || !el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

export default function Landing() {
  const [ringsRef, ringsSeen] = useSeenOnce<HTMLDivElement>()
  const user = useSession((s) => s.user)
  const reportHref = user ? '/citizen/report/new' : '/login?next=/citizen/report/new'

  useEffect(() => {
    const prev = document.title
    document.title = 'SIGAW: report a hazard, follow the fix'
    return () => { document.title = prev }
  }, [])

  return (
    <div className="bg-ground">
      <a href="#main" className="skip-link">Skip to content</a>
      <Nav reportHref={reportHref} />

      <Hero reportHref={reportHref} />

      <TryMap />
      <Gap />
      <Alerts />
      <Accountability />
      <ForLgus />
      <DemoStrip />

      <section id="start" className="relative isolate scroll-mt-16 overflow-hidden bg-signal py-24 text-ink md:py-36">
        <div ref={ringsRef} aria-hidden="true" className="pointer-events-none absolute -right-32 top-1/2 -z-10 grid size-[46rem] -translate-y-1/2 place-items-center md:right-0 md:size-[44rem] lg:right-[max(0px,calc(50%-34rem))]">
          <Rings burst={ringsSeen ? 'go' : 'wait'} className="absolute inset-0 size-full text-brand-800/30 md:[mask-image:radial-gradient(circle,transparent_0_24%,#000_46%,#000_72%,transparent_98%)]" />
          <LogoMark tone="dark" className="relative hidden h-44 -rotate-6 md:block lg:h-52" />
        </div>
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-[clamp(2.6rem,6vw,4.75rem)] font-bold leading-[0.98] tracking-[-0.025em]"><span className="block">Shout it. Pin it.</span><span className="block">See it fixed.</span></h2>
          <p className="mt-7 max-w-[44ch] text-xl leading-relaxed text-ink-2">It takes a photo and a pin. The crew for your area receives it, and you see each status change until it is resolved.</p>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link to={reportHref} className="group inline-flex h-16 items-center gap-3 rounded-md bg-ink px-10 text-xl font-bold text-white transition-colors hover:bg-brand-800">
              Report a hazard
              <ArrowRight className="size-6 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <a href="#demo" className="text-lg font-semibold text-ink underline underline-offset-4">Try the demo first</a>
          </div>
        </div>
      </section>

      <footer className="bg-brand-800 text-brand-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-sm md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-3">
            <Logo tone="light" />
            <p className="max-w-[62ch]">System for Incident Geotagging, Alerting and Watch. Sigaw means shout. Group 4 built this as a demo: reports and people are sample data, and SMS, email and payments are simulated.</p>
            <p className="max-w-[62ch] text-brand-100/80">
              Photos, cropped and resized: <a href="https://commons.wikimedia.org/wiki/File:Quiapo,_Manila_Floods_Habagat-Carina_2024-1.jpg" className="underline underline-offset-2" rel="noopener noreferrer">flooded Quiapo street</a> by Michael Peronce, and <a href="https://commons.wikimedia.org/wiki/File:Old_Sta._Mesa_St.,_Santa_Mesa,_Manila,_Jul_2026_(2).jpg" className="underline underline-offset-2" rel="noopener noreferrer">Old Sta. Mesa Street</a> by Ralff Nestor Nacor, both <a href="https://creativecommons.org/licenses/by-sa/4.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY-SA 4.0</a> via Wikimedia Commons. Roadside garbage, a street worker clearing a gutter (both CC0, Judgefloro) and a street crew on the sidewalk (P1898, <a href="https://creativecommons.org/licenses/by/4.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY 4.0</a>) are from Wikimedia Commons too. The flooded-street loop is <a href="https://commons.wikimedia.org/wiki/File:Flooding_in_Hereford_Street,_Project_8,_Quezon_City,_Philippines_from_Typhoon_Ketsana_(Ondoy)_1.webm" className="underline underline-offset-2" rel="noopener noreferrer">flooding in Project 8, Quezon City</a> during Typhoon Ondoy (2009) by Exec8, <a href="https://creativecommons.org/licenses/by-sa/4.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY-SA 4.0</a> via Wikimedia Commons, resized. Other app photos are placeholders from the team.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-3 font-semibold text-white">
            {NAV.map((n) => <a key={n.id} href={`#${n.id}`} className="underline-offset-4 hover:underline">{n.label}</a>)}
            <Link to="/login" className="underline-offset-4 hover:underline">Sign in</Link>
            <button type="button" onClick={() => window.scrollTo({ top: 0 })} className="inline-flex items-center gap-1.5 rounded-md border border-white/30 px-3 py-2 transition-colors hover:bg-white/10">
              <ArrowUp className="size-4" aria-hidden="true" />Back to top
            </button>
          </nav>
        </div>
      </footer>
    </div>
  )
}
