import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ContourArt } from '@/components/ContourArt'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { HeroStage } from './HeroMap'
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
    const on = () => setPast(window.scrollY > 520)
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

      <header className="relative isolate overflow-hidden bg-brand-700 text-brand-50">
        <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100 [&>g:nth-of-type(n+2)]:hidden" />
        <main id="main" tabIndex={-1} className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-28 md:pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pt-32">
          <div className="relative z-10">
            <h1 className="text-[clamp(2.9rem,5.3vw,4.6rem)] font-bold leading-[0.95] tracking-[-0.035em] text-white">
              <span className="block whitespace-nowrap">Pin the hazard.</span>
              <span className="block whitespace-nowrap text-signal">Follow the fix.</span>
            </h1>
            <p className="mt-7 max-w-[38ch] text-xl text-brand-100">
              Residents report clogged drains, open manholes and other hazards with a photo and a pin. SIGAW sends each report to the LGU crew for that area and keeps the proof when the job is done.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to={reportHref} className="group inline-flex h-12 items-center gap-2 rounded-md bg-signal px-6 text-base font-semibold text-ink transition-colors hover:bg-signal-hover">
                Report a hazard
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#lgu" className="inline-flex h-12 items-center rounded-md border border-white/35 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">For LGUs</a>
            </div>
            <p className="mt-6 max-w-[44ch] text-sm text-brand-100">A student project by Group 4, running on sample data for Sta.&nbsp;Mesa, Manila.</p>
          </div>
          <HeroStage />
        </main>
      </header>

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
            <p className="max-w-[62ch] text-brand-100/80">Hazard photos are placeholders supplied by the team. Sample proof photo: &ldquo;Rynsztok&rdquo; by Panek, <a href="https://creativecommons.org/licenses/by/3.0" className="underline underline-offset-2" rel="noopener noreferrer">CC BY 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Rynsztok.jpg" className="underline underline-offset-2" rel="noopener noreferrer">Wikimedia Commons</a>.</p>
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
