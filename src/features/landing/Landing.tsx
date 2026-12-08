import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ContourArt } from '@/components/ContourArt'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { HeroStage } from './HeroMap'
import { Rings } from './Parts'
import { Story } from './Story'
import { Accountability, Alerts, DemoStrip, ForLgus, Gap } from './Sections'

const NAV = [
  { href: '#how', label: 'How it works' },
  { href: '#alerts', label: 'Alerts' },
  { href: '#lgu', label: 'For LGUs' },
  { href: '#demo', label: 'Demo' },
]

function Nav({ reportHref }: { reportHref: string }) {
  const user = useSession((s) => s.user)
  const [past, setPast] = useState(false)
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
        <nav aria-label="Page sections" className={cn('hidden items-center gap-7 text-sm font-medium md:flex', past ? 'text-ink-2' : 'text-brand-100')}>
          {NAV.map((n) => <a key={n.href} href={n.href} className={cn('underline-offset-4 hover:underline', past ? 'hover:text-ink' : 'hover:text-white')}>{n.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link to={user ? ROLE_HOME[user.role] : '/login'}
            className={cn('hidden h-10 items-center rounded-md border px-4 text-sm font-semibold transition-colors sm:inline-flex', past ? 'border-line-strong text-ink hover:bg-sunken' : 'border-white/30 text-white hover:bg-white/10')}>
            {user ? 'Open the app' : 'Sign in'}
          </Link>
          <Link to={reportHref}
            className={cn('inline-flex h-10 items-center rounded-md bg-signal-ink px-4 text-sm font-semibold text-white transition-all hover:bg-[#9c3808]', past ? 'opacity-100' : 'pointer-events-none -translate-y-1 opacity-0 sm:pointer-events-auto sm:translate-y-0 sm:opacity-100')}>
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
    document.title = 'SIGAW: report a hazard, get it fixed'
    return () => { document.title = prev }
  }, [])

  return (
    <div className="bg-ground">
      <a href="#main" className="skip-link">Skip to content</a>
      <Nav reportHref={reportHref} />

      <header className="relative isolate overflow-hidden bg-brand-700 text-brand-50">
        <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100 [&>g:nth-of-type(n+2)]:hidden" />
        <Rings className="absolute -left-48 bottom-[-18rem] -z-10 size-[44rem] text-brand-100 opacity-15" pulse />
        <main id="main" tabIndex={-1} className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-28 md:pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pt-32">
          <div className="relative z-10">
            <h1 className="text-[clamp(2.9rem,5.3vw,4.6rem)] font-bold leading-[0.95] tracking-[-0.035em] text-white">
              <span className="block whitespace-nowrap">Shout it.</span>
              <span className="block whitespace-nowrap">Pin it.</span>
              <span className="block whitespace-nowrap text-signal">Get it fixed.</span>
            </h1>
            <p className="mt-7 max-w-[36ch] text-xl text-brand-100">
              Isigaw mo, i-pin mo, aayusin. SIGAW turns what residents see on the street into geotagged reports an LGU can route, act on and prove.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to={reportHref} className="group inline-flex h-12 items-center gap-2 rounded-md bg-signal px-6 text-base font-semibold text-ink transition-colors hover:bg-[#ff7a2e]">
                Report a hazard
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#lgu" className="inline-flex h-12 items-center rounded-md border border-white/35 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">For LGUs</a>
            </div>
            <p className="mt-6 max-w-[44ch] text-sm text-brand-100">A student project by Group 4, running on sample data for Sta. Mesa, Manila.</p>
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

      <section className="relative isolate overflow-hidden py-28 text-center md:py-40">
        <Rings className="absolute left-1/2 top-1/2 -z-10 size-[60rem] max-w-none -translate-x-1/2 -translate-y-1/2 text-brand-600 opacity-[0.1]" pulse />
        <div className="mx-auto max-w-4xl px-5">
          <h2 className="text-[clamp(2.6rem,7vw,5.5rem)] font-bold leading-[0.96] tracking-[-0.035em]">See something on your street?</h2>
          <p className="mx-auto mt-6 max-w-[44ch] text-xl text-ink-2">It takes a photo and a pin. The crew for your area takes it from there.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to={reportHref} className="group inline-flex h-13 items-center gap-2 rounded-md bg-signal-ink px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#9c3808]">
              Report a hazard
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <a href="#lgu" className="inline-flex items-center rounded-md border border-line-strong px-7 py-3.5 text-base font-semibold transition-colors hover:bg-sunken">Bring it to your LGU</a>
          </div>
        </div>
      </section>

      <footer className="bg-brand-800 text-brand-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-sm md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-3">
            <Logo tone="light" />
            <p className="max-w-[62ch]">System for Incident Geotagging, Alerting and Watch. Sigaw means shout. Built by Group 4 as a demo: reports and people are sample data, and SMS, email and payments are simulated.</p>
            <p className="max-w-[62ch] text-brand-100/80">Hazard photos are placeholders supplied by the team.</p>
          </div>
          <nav aria-label="Footer" className="flex gap-6 font-semibold text-white">
            <Link to="/login" className="underline underline-offset-4">Sign in</Link>
            <a href="#lgu" className="underline underline-offset-4">For LGUs</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
