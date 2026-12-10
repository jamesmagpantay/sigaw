import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { StatusBadge } from '@/components/StatusBadge'
import type { ReportStatus } from '@/types'
import { Compare } from './Compare'
import { HeroStage } from './HeroMap'
import { Accountability, Alerts, DemoStrip, ForLgus, Gap, InterestForm } from './Sections'

const NAV = [
  { id: 'how', label: 'How it works' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'lgu', label: 'For LGUs' },
  { id: 'demo', label: 'Demo' },
  { id: 'contact', label: 'Get started' },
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

const STEPS: { who: string; title: string; body: string; status: ReportStatus }[] = [
  { who: 'Citizen', title: 'A neighbor reports it', body: 'Add a photo, a pin and a category. The report is geotagged when it is filed, so nobody needs to know which office to call.', status: 'pending' },
  { who: 'LGU admin', title: 'It lands with the right crew', body: 'The pin decides the area, and the area decides the LGU team. The admin sees the photo and the exact spot, then assigns a worker.', status: 'assigned' },
  { who: 'Worker', title: 'The worker acts', body: 'The worker finds the report in their queue, goes to the location and records what was done. The status updates for everyone following it.', status: 'in_progress' },
  { who: 'Citizen and LGU', title: 'Proof closes it', body: 'The worker uploads a resolution photo and the time goes on the record. The resident who reported it is notified.', status: 'resolved' },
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

  function jump(i: number) {
    const el = wrap.current
    if (!el) return
    const travel = el.offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + ((i + 0.5) / STAGES) * travel, behavior: 'smooth' })
  }

  return (
    <header ref={wrap} id="hero" className="relative mt-16 h-[calc(100svh+300svh)]">
      <span id="how" aria-hidden="true" className="absolute left-0 top-[16%] -mt-16" />
      <Compare
        intro eager start={54} handleAt={30} progress={progress}
        before={{ src: '/landing/hero-before.jpg', alt: 'A Manila street under knee-deep floodwater, with people wading past a school wall', label: 'Reported', position: '50% 60%' }}
        after={{ src: '/landing/hero-after.jpg', alt: 'A dry Old Sta. Mesa street with clear gutters and a crosswalk', label: 'Resolved', position: '50% 60%' }}
        className="sticky top-16 h-[calc(100svh-4rem)] min-h-[34rem]"
      >
        <main id="main" tabIndex={-1} className="pointer-events-none absolute inset-x-0 bottom-0 z-30">
          <div className="mx-auto max-w-6xl px-5">
            <div className="pointer-events-auto max-w-[26rem] bg-brand-800 p-6 text-brand-50 md:p-7">
              <div className="flex gap-1.5" role="group" aria-label="Walk through one report">
                {Array.from({ length: STAGES }, (_, i) => (
                  <button key={i} type="button" onClick={() => jump(i)} aria-label={i === 0 ? 'Overview' : `Step ${i}: ${STEPS[i - 1].title}`} aria-current={i === stage ? 'step' : undefined}
                    className="group -my-2 h-6 flex-1">
                    <span className={cn('block h-1 rounded-full transition-colors', i <= stage ? 'bg-signal' : 'bg-white/25 group-hover:bg-white/45')} />
                  </button>
                ))}
              </div>

              <div key={stage} className="mt-5 motion-safe:animate-[fade-in_0.35s_ease-out]" aria-live="polite">
                {step ? (
                  <>
                    <div className="flex items-center gap-3"><StatusBadge status={step.status} /><span className="text-sm text-brand-100">{step.who}</span></div>
                    <h2 className="mt-3 text-balance text-2xl font-bold leading-tight text-white">{step.title}</h2>
                    <p className="mt-2.5 max-w-[42ch] leading-relaxed text-brand-100">{step.body}</p>
                  </>
                ) : (
                  <>
                    <h1 className="text-balance text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-[1.1] text-white">Report a hazard and see the proof it was fixed</h1>
                    <p className="mt-3 max-w-[42ch] leading-relaxed text-brand-100">Take a photo and drop a pin. SIGAW sends it to the LGU crew for your area and keeps the proof.</p>
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link to={reportHref} className="group inline-flex h-12 items-center gap-2.5 rounded-md bg-signal px-6 text-base font-bold text-ink transition-colors hover:bg-signal-hover">
                  Report a hazard
                  <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                {stage === 0 && <button type="button" onClick={() => jump(1)} className="font-semibold text-white underline underline-offset-4 hover:text-signal">See how it works</button>}
              </div>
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

export default function Landing() {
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

      <section id="contact" className="scroll-mt-16 bg-sunken/70 py-24 md:py-32">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-14 px-5 md:grid-cols-2 md:gap-20">
          <div>
            <h2 className="max-w-[14ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.02em]">Report a hazard on your street</h2>
            <p className="mt-6 max-w-[44ch] text-lg text-ink-2">It takes a photo and a pin. The crew for your area receives it, and you see each status change until it is resolved.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link to={reportHref} className="group inline-flex h-12 items-center gap-2 rounded-md bg-brand-600 px-6 text-base font-semibold text-white transition-colors hover:bg-brand-700">
                Report a hazard
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#demo" className="font-semibold text-brand-700 underline underline-offset-4">Try the demo first</a>
            </div>
          </div>
          <InterestForm />
        </div>
      </section>

      <footer className="bg-brand-800 text-brand-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-sm md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-3">
            <Logo tone="light" />
            <p className="max-w-[62ch]">System for Incident Geotagging, Alerting and Watch. Sigaw means shout. Group 4 built this as a demo: reports and people are sample data, and SMS, email and payments are simulated.</p>
            <p className="max-w-[62ch] text-brand-100/80">
              Photos, cropped and resized: <a href="https://commons.wikimedia.org/wiki/File:Quiapo,_Manila_Floods_Habagat-Carina_2024-1.jpg" className="underline underline-offset-2" rel="noopener noreferrer">flooded Quiapo street</a> by Michael Peronce, and <a href="https://commons.wikimedia.org/wiki/File:Old_Sta._Mesa_St.,_Santa_Mesa,_Manila,_Jul_2026_(2).jpg" className="underline underline-offset-2" rel="noopener noreferrer">Old Sta. Mesa Street</a> by Ralff Nestor Nacor, both <a href="https://creativecommons.org/licenses/by-sa/4.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY-SA 4.0</a> via Wikimedia Commons. Drain proof photo: &ldquo;Rynsztok&rdquo; by Panek, <a href="https://creativecommons.org/licenses/by/3.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Rynsztok.jpg" className="underline underline-offset-2" rel="noopener noreferrer">Wikimedia Commons</a>. Other hazard photos are placeholders from the team.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-3 font-semibold text-white">
            {NAV.slice(0, 4).map((n) => <a key={n.id} href={`#${n.id}`} className="underline-offset-4 hover:underline">{n.label}</a>)}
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
