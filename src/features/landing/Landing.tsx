import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { Compare } from './Compare'
import { HeroStage } from './HeroMap'
import { ContourArt } from '@/components/ContourArt'
import { Story } from './Story'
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
  const [past, setPast] = useState(false)
  const active = useActiveSection(NAV_IDS)
  useEffect(() => {
    const on = () => setPast(window.scrollY > (document.getElementById('hero')?.offsetHeight ?? window.innerHeight) - 96)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <div className={cn('fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow] duration-300', past ? 'bg-ground shadow-[0_1px_0_var(--color-line)]' : 'bg-transparent')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link to="/" aria-label="SIGAW home"><Logo tone={past ? 'dark' : 'light'} /></Link>
        <nav aria-label="Page sections" className={cn('hidden items-center gap-1 text-sm font-medium lg:flex', past ? 'text-ink-2' : 'text-brand-100')}>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined}
              className={cn(
                'rounded-md px-3 py-2 transition-colors',
                past ? 'hover:bg-sunken hover:text-ink' : 'hover:bg-white/10 hover:text-white',
                active === n.id && (past ? 'bg-brand-50 text-brand-700' : 'bg-white/15 text-white'),
              )}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link to={user ? ROLE_HOME[user.role] : '/login'}
            className={cn('hidden h-10 items-center rounded-md border px-4 text-sm font-semibold transition-colors sm:inline-flex', past ? 'border-line-strong text-ink hover:bg-sunken' : 'border-white/30 text-white hover:bg-white/10')}>
            {user ? 'Open the app' : 'Sign in'}
          </Link>
          <Link to={reportHref}
            className={cn('inline-flex h-10 items-center rounded-md bg-signal px-4 text-sm font-semibold text-ink ring-1 ring-inset ring-brand-800/25 transition-[background-color,opacity,transform] hover:bg-signal-hover', past ? 'opacity-100' : 'pointer-events-none -translate-y-1 opacity-0 sm:pointer-events-auto sm:translate-y-0 sm:opacity-100')}>
            Report a hazard
          </Link>
        </div>
      </div>
    </div>
  )
}

/** The pinned hero. Scrolling through it slides the divider from the flooded street to the resolved one. */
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

  return (
    <header ref={wrap} id="hero" className="relative h-[calc(100svh+75svh)]">
      <Compare
        intro eager start={54} handleAt={34} progress={progress}
        before={{ src: '/landing/hero-before.jpg', alt: 'A Manila street under knee-deep floodwater, with people wading past a school wall', label: 'Reported', position: '50% 60%' }}
        after={{ src: '/landing/hero-after.jpg', alt: 'A dry Old Sta. Mesa street with clear gutters and a crosswalk', label: 'Resolved', position: '50% 60%' }}
        className="sticky top-0 h-[100svh] min-h-[40rem]"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-40 bg-gradient-to-b from-brand-800/80 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[66%] bg-gradient-to-t from-brand-800/95 via-brand-800/60 to-transparent" />
        <main id="main" tabIndex={-1} className="pointer-events-none absolute inset-x-0 bottom-0 z-30">
          <div className="mx-auto max-w-6xl px-5 pb-8 md:pb-10">
            <h1 className="max-w-[20ch] text-balance text-[clamp(2.5rem,5.4vw,4.75rem)] font-bold leading-[1.02] tracking-[-0.03em] text-white [text-shadow:0_2px_24px_rgb(8_58_49/0.55)]">
              Report a hazard and see the proof it was fixed
            </h1>
            <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-brand-50 [text-shadow:0_1px_12px_rgb(8_58_49/0.7)] md:text-xl">
              Take a photo and drop a pin. SIGAW sends the report to the LGU crew for your area and keeps the proof when the job is done.
            </p>
            <div className="pointer-events-auto mt-9 flex flex-wrap items-center gap-4">
              <Link to={reportHref} className="group inline-flex h-12 items-center gap-2 rounded-md bg-signal px-6 text-base font-semibold text-ink transition-colors hover:bg-signal-hover">
                Report a hazard
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#lgu" className="inline-flex h-12 items-center rounded-md border border-white/40 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">For LGUs</a>
            </div>
            <p className="mt-12 max-w-[56ch] text-sm leading-relaxed text-brand-100">
              Drag the pane or scroll. Sample photos from two Manila streets, credited below.
            </p>
          </div>
        </main>
      </Compare>
    </header>
  )
}

/** The interactive map: drop a pin and watch it route to an area crew. */
function TryMap() {
  return (
    <section id="try" className="relative isolate scroll-mt-16 overflow-hidden bg-brand-700 text-brand-50">
      <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100 [&>g:nth-of-type(n+2)]:hidden" />
      <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
        <div className="mb-14 md:mb-16">
          <h2 className="max-w-[18ch] text-balance text-[clamp(2.2rem,4.6vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.03em] text-white">Drop a pin and see who gets it</h2>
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
      <Story />
      <Alerts />
      <Accountability />
      <ForLgus />
      <DemoStrip />

      <section id="contact" className="scroll-mt-16 bg-sunken/70 py-24 md:py-32">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-14 px-5 md:grid-cols-2 md:gap-20">
          <div>
            <h2 className="max-w-[14ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.03em]">Report a hazard on your street</h2>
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
