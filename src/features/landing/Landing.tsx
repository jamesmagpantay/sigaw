import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ContourArt } from '@/components/ContourArt'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { HeroMap } from './HeroMap'
import { Alerts, DemoStrip, Gap, HowItWorks, Ledger, Roles } from './Sections'

const NAV = [
  { href: '#how', label: 'How it works' },
  { href: '#roles', label: 'Who uses it' },
  { href: '#alerts', label: 'Alerts' },
  { href: '#demo', label: 'Demo' },
]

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

      <header className="relative isolate overflow-hidden bg-brand-700 text-brand-50">
        <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <Link to="/" aria-label="SIGAW home"><Logo tone="light" /></Link>
          <nav aria-label="Page sections" className="hidden items-center gap-7 text-sm font-medium md:flex">
            {NAV.map((n) => <a key={n.href} href={n.href} className="text-brand-100 underline-offset-4 transition-colors hover:text-white hover:underline">{n.label}</a>)}
          </nav>
          <Link
            to={user ? ROLE_HOME[user.role] : '/login'}
            className="inline-flex h-10 items-center rounded-md border border-white/30 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            {user ? 'Open the app' : 'Sign in'}
          </Link>
        </div>

        <main id="main" tabIndex={-1} className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 md:pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pt-14">
          <div>
            <h1 className="text-[clamp(2.9rem,7vw,5.5rem)] font-bold leading-[0.98] tracking-[-0.03em] text-white">
              <span className="block">Shout it.</span>
              <span className="block">Pin it.</span>
              <span className="block">Get it fixed.</span>
            </h1>
            <p className="mt-6 max-w-[34ch] text-xl text-brand-100">
              Isigaw mo, i-pin mo, aayusin. SIGAW turns what residents see on the street into geotagged reports the LGU can act on.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                to={reportHref}
                className="inline-flex h-12 items-center gap-2 rounded-md bg-signal px-6 text-base font-semibold text-ink transition-colors hover:bg-[#ff7a2e]"
              >
                Report a hazard
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href="#demo" className="inline-flex h-12 items-center rounded-md border border-white/35 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">
                Explore the demo
              </a>
            </div>
            <p className="mt-6 max-w-[44ch] text-sm text-brand-100">A student project by Group 4, running on sample data for Sta. Mesa, Manila.</p>
          </div>
          <HeroMap />
        </main>
      </header>

      <Gap />
      <HowItWorks />
      <Roles />
      <Alerts />
      <Ledger />
      <DemoStrip />

      <section className="mx-auto max-w-6xl px-5 py-24 text-center md:py-32">
        <h2 className="mx-auto max-w-[18ch] text-[clamp(2.25rem,5vw,4rem)] font-bold">See something on your street?</h2>
        <p className="mx-auto mt-5 max-w-[46ch] text-lg text-ink-2">It takes a photo and a pin. The crew for your area takes it from there.</p>
        <Link
          to={reportHref}
          className="mt-8 inline-flex h-12 items-center gap-2 rounded-md bg-signal-ink px-7 text-base font-semibold text-white transition-colors hover:bg-[#9c3808]"
        >
          Report a hazard
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      <footer className="border-t border-line bg-sunken/60">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm text-ink-2 md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-2">
            <Logo className="[&_span]:text-ink" />
            <p className="max-w-[60ch]">
              System for Incident Geotagging, Alerting and Watch. Sigaw means shout. Built by Group 4 as a demo: reports and people are sample data, and SMS, email and payments are simulated.
            </p>
            <p className="max-w-[60ch] text-ink-3">Hazard photos are placeholders supplied by the team.</p>
          </div>
          <Link to="/login" className="font-semibold text-brand-700 underline underline-offset-4">Sign in</Link>
        </div>
      </footer>
    </div>
  )
}
