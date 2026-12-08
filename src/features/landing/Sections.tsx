import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BellRing, Check, Loader2 } from 'lucide-react'
import { buildSeed } from '@/data/seed'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { fieldClass } from '@/components/ui'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { Duotone, ProofArt, Rings } from './Parts'

/* ---------- The gap ---------- */

export function Gap() {
  return (
    <section className="relative overflow-hidden py-24 md:py-36">
      <Rings className="absolute -left-40 top-6 size-[40rem] text-brand-600 opacity-[0.09]" />
      <div className="relative mx-auto max-w-6xl px-5">
        <h2 className="max-w-[15ch] text-[clamp(2.6rem,7.2vw,6rem)] font-bold leading-[0.96] tracking-[-0.035em]">
          Residents see it first. The city hears last.
        </h2>
        <div className="mt-14 grid gap-10 md:grid-cols-12 md:gap-12">
          <Duotone
            src="/hazards/drainage-1.jpg" alt="A drain packed with plastic and leaves"
            stamp={{ coords: '14.5987° N, 121.0102° E', area: 'Old Sta. Mesa' }}
            className="aspect-[4/3] rounded-xl shadow-pop md:col-span-7"
          />
          <div className="flex flex-col gap-6 md:col-span-5 md:pt-10">
            <p className="max-w-[44ch] text-xl text-ink-2">
              A blocked drain is obvious to everyone who walks past it. To the LGU it stays invisible until someone phones in, or the street goes under.
            </p>
            <p className="max-w-[44ch] text-ink-2">
              Crews end up reacting to damage instead of responding to reports. SIGAW closes the gap: every report arrives with a photo, a pin, and the crew for that area already attached.
            </p>
            <Duotone
              src="/hazards/flooding-1.jpg" alt="A flooded street"
              stamp={{ coords: '14.6061° N, 121.0191° E', area: 'Aurora and Teresa' }}
              className="mt-2 aspect-[16/10] rounded-xl shadow-pop md:-ml-16"
            />
          </div>
        </div>
        <p className="mt-6 text-sm text-ink-3">Sample photos with sample geotags.</p>
      </div>
    </section>
  )
}

/* ---------- Alerts ---------- */

const NOTES = [
  { tone: 'text-danger', type: 'Disaster alert', text: 'Flood warning: heavy rain expected tonight. Move valuables up and avoid low streets.' },
  { tone: 'text-st-pending', type: 'Hazard', text: 'Road partly closed on V. Mapa while crews clear a fallen tree.' },
  { tone: 'text-st-assigned', type: 'Advisory', text: 'Drainage declogging along Pureza this week. Keep canals free of trash.' },
]

export function Alerts() {
  return (
    <section id="alerts" className="mx-auto grid max-w-6xl scroll-mt-16 grid-cols-[minmax(0,1fr)] items-center gap-14 px-5 py-24 md:grid-cols-2 md:gap-20 md:py-36">
      <div>
        <h2 className="text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.03em]">When the rain is coming, the area hears first</h2>
        <div className="mt-7 max-w-[52ch] space-y-4 text-lg text-ink-2">
          <p>An admin sends an alert to one area. Everyone who lives there gets it in their notifications, with the type spelled out, so a flood warning never reads like a schedule change.</p>
          <p className="text-base text-ink-3">In this demo, SMS and email delivery are simulated. Alerts appear inside the app.</p>
        </div>
        <div className="mt-8 flex items-center gap-5">
          <svg viewBox="0 0 120 120" className="size-28 shrink-0 overflow-visible rounded-lg border border-line bg-sunken" role="img" aria-label="An alert covering one of four zones">
            <path d="M60 0V120M0 60H120" stroke="var(--color-brand-600)" strokeOpacity=".5" strokeDasharray="3 3" />
            <rect x="0" y="60" width="60" height="60" fill="var(--color-brand-600)" fillOpacity=".14" />
            <g fill="none" stroke="var(--color-signal)" strokeWidth="1.6">
              {[0, 0.6, 1.2].map((d) => <circle key={d} className="pin-ripple" cx="30" cy="90" r="9" style={{ animationDelay: `${d}s` }} />)}
            </g>
            <circle cx="30" cy="90" r="4" fill="var(--color-signal)" />
          </svg>
          <p className="max-w-[30ch] text-sm text-ink-2">An alert reaches residents of the zone it is sent to, not the whole city.</p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-sm rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-[0_30px_50px_-24px_rgb(22_35_31/0.6)]">
        <div className="relative isolate overflow-hidden rounded-[1.8rem] bg-brand-800 px-4 pb-8 pt-7 text-white">
          <Rings className="absolute left-1/2 top-24 -z-10 size-[30rem] -translate-x-1/2 text-brand-100 opacity-20" pulse />
          <p className="text-center text-sm text-brand-100">Tuesday</p>
          <p className="tnum text-center font-display text-6xl font-semibold leading-none">9:41</p>
          <ul className="mt-9 space-y-2.5">
            {NOTES.map((n, i) => (
              <li key={n.type} className="rounded-2xl bg-ground/95 p-3.5 text-ink motion-safe:animate-[row-in_0.7s_var(--ease-out-expo)_both]" style={{ animationDelay: `${0.3 + i * 0.5}s` }}>
                <p className={cn('flex items-center gap-1.5 text-xs font-semibold', n.tone)}><BellRing className="size-3.5" aria-hidden="true" />{n.type}</p>
                <p className="mt-1 text-sm leading-snug">{n.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/* ---------- Accountability ---------- */

function ProofSlider() {
  const [v, setV] = useState(55)
  return (
    <div className="relative isolate aspect-[4/3] select-none overflow-hidden rounded-xl bg-brand-800 shadow-pop focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600">
      <ProofArt className="absolute inset-0 size-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - v}% 0 0)` }}>
        <img src="/hazards/drainage-1.jpg" alt="" width="640" height="480" className="size-full object-cover" />
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white">Reported</span>
      <span className="absolute right-3 top-3 rounded-full bg-st-resolved px-2.5 py-1 text-xs font-semibold text-white">Proof</span>
      <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${v}%` }}>
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-xs font-bold text-brand-700 shadow-pop">&harr;</span>
      </span>
      <input type="range" min={0} max={100} value={v} onChange={(e) => setV(+e.target.value)} aria-label="Compare the reported photo with the proof photo" className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
    </div>
  )
}

const RECORD = [
  ['Reported', 'Maria Santos, with photo and pin'],
  ['Assigned', 'Jun dela Cruz, crew for Old Sta. Mesa'],
  ['Action taken', 'Canal cleared of plastic and silt'],
  ['Proof uploaded', 'Resolution photo and time on file'],
]

function Ledger() {
  const rows = useMemo(() => {
    const db = buildSeed(Date.UTC(2026, 11, 1))
    const byArea = db.areas.map((a) => {
      const rs = db.reports.filter((r) => r.area_id === a.area_id)
      return { name: a.area_name, total: rs.length, resolved: rs.filter((r) => r.status === 'resolved').length }
    })
    const created = new Map(db.reports.map((r) => [r.report_id, new Date(r.created_at).getTime()]))
    const hours = db.assignments.filter((x) => x.resolved_at && created.has(x.report_id)).map((x) => (new Date(x.resolved_at!).getTime() - created.get(x.report_id)!) / 36e5)
    return { byArea, avg: hours.length ? Math.round(hours.reduce((s, h) => s + h, 0) / hours.length) : null, total: db.reports.length }
  }, [])
  const resolved = rows.byArea.reduce((s, r) => s + r.resolved, 0)
  return (
    <div className="mt-16 overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[28rem] text-left">
        <caption className="border-b border-line px-5 py-3 text-left text-sm text-ink-2">
          What the demo database holds right now. Sample data{rows.avg !== null && `, resolved reports took about ${rows.avg} hours from report to proof`}.
        </caption>
        <thead>
          <tr className="text-sm text-ink-3">
            <th scope="col" className="px-5 py-2.5 font-medium">Area</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Reports</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Resolved</th>
            <th scope="col" className="px-5 py-2.5 text-right font-medium">Still open</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.byArea.map((r) => (
            <tr key={r.name}>
              <th scope="row" className="px-5 py-3 font-medium">{r.name}</th>
              <td className="tnum px-3 py-3 text-right">{r.total}</td>
              <td className="tnum px-3 py-3 text-right text-st-resolved">{r.resolved}</td>
              <td className="tnum px-5 py-3 text-right">{r.total - r.resolved}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line-strong bg-ground font-semibold">
            <th scope="row" className="px-5 py-3">All areas</th>
            <td className="tnum px-3 py-3 text-right">{rows.total}</td>
            <td className="tnum px-3 py-3 text-right text-st-resolved">{resolved}</td>
            <td className="tnum px-5 py-3 text-right">{rows.total - resolved}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

export function Accountability() {
  return (
    <section className="bg-sunken/70 py-24 md:py-36">
      <div className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-14 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-20">
          <div className="order-2 md:order-1"><ProofSlider />
            <p className="mt-3 text-sm text-ink-3">Drag to compare. The proof photo here is an illustration; in the app it is the worker&rsquo;s own photo.</p>
          </div>
          <div className="order-1 md:order-2">
            <h2 className="text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.03em]">Every report leaves a record</h2>
            <ol className="mt-8 space-y-0">
              {RECORD.map(([t, d]) => (
                <li key={t} className="flex gap-4 border-t border-line-strong/70 py-3.5 first:border-t-0">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Check className="size-3" strokeWidth={3} aria-hidden="true" /></span>
                  <span><span className="block font-semibold">{t}</span><span className="block text-ink-2">{d}</span></span>
                </li>
              ))}
            </ol>
            <p className="mt-4 max-w-[50ch] text-ink-2">The same system pays the workers who did the work, so payroll no longer means lining up in person for a salary.</p>
          </div>
        </div>
        <Ledger />
      </div>
    </section>
  )
}

/* ---------- For LGUs ---------- */

const FLOW = [
  ['A pin', 'Every report carries its exact location.'],
  ['An area', 'The location picks the zone it belongs to.'],
  ['An LGU crew', 'That zone has a team responsible for it.'],
  ['A worker', 'An admin assigns one person and the work is recorded.'],
]

const KEY = 'sigaw.lgu-interest.v1'

function InterestForm() {
  const [done, setDone] = useState(false)
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    try {
      const prev = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown[]
      localStorage.setItem(KEY, JSON.stringify([...prev, { ...data, at: new Date().toISOString() }]))
    } catch { /* storage unavailable: the confirmation below still tells the truth */ }
    setDone(true)
  }
  if (done) {
    return (
      <div role="status" className="rounded-xl border border-line bg-surface p-6">
        <p className="font-display text-xl font-semibold">Thanks, noted.</p>
        <p className="mt-2 text-ink-2">This is a student demo, so your details are stored only in this browser and are not sent to anyone.</p>
      </div>
    )
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-line bg-surface p-6 shadow-pop">
      <div>
        <h3 className="font-display text-xl font-semibold">Is your LGU interested?</h3>
        <p className="mt-1 text-sm text-ink-2">Leave a note and a contact. This demo keeps it on your device only.</p>
      </div>
      <div>
        <label htmlFor="lgu" className="mb-1.5 block text-sm font-medium">LGU or office</label>
        <input id="lgu" name="lgu" required autoComplete="organization" className={cn(fieldClass, 'h-11')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="who" className="mb-1.5 block text-sm font-medium">Your name</label>
          <input id="who" name="name" required autoComplete="name" className={cn(fieldClass, 'h-11')} />
        </div>
        <div>
          <label htmlFor="mail" className="mb-1.5 block text-sm font-medium">Email</label>
          <input id="mail" name="email" type="email" required autoComplete="email" spellCheck={false} className={cn(fieldClass, 'h-11')} />
        </div>
      </div>
      <div>
        <label htmlFor="note" className="mb-1.5 block text-sm font-medium">What would you want it to handle? <span className="text-ink-3">(optional)</span></label>
        <textarea id="note" name="note" rows={3} className={cn(fieldClass, 'py-2.5')} />
      </div>
      <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
        Send my interest <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </form>
  )
}

export function ForLgus() {
  return (
    <section id="lgu" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-24 md:py-36">
      <h2 className="max-w-[18ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.03em]">Built so the LGU can see, assign and answer</h2>
      <p className="mt-6 max-w-[56ch] text-lg text-ink-2">
        SIGAW does not replace the crews. It tells them where to go, who is responsible, and keeps the proof that the job was done.
      </p>
      <ol className="mt-14 grid gap-0 md:grid-cols-4">
        {FLOW.map(([t, d], i) => (
          <li key={t} className="relative border-t-2 border-brand-600 pb-8 pr-6 pt-5 md:pb-0">
            <span className="absolute -top-[7px] left-0 size-3 rounded-full bg-signal" aria-hidden="true" />
            <p className="font-display text-2xl font-semibold">{t}</p>
            <p className="mt-1.5 text-ink-2">{d}</p>
            {i < FLOW.length - 1 && <span className="sr-only">leads to</span>}
          </li>
        ))}
      </ol>
      <div className="mt-20 grid grid-cols-[minmax(0,1fr)] items-start gap-12 md:grid-cols-2 md:gap-20">
        <ul className="space-y-6 text-lg">
          {[
            ['Reports arrive sorted by area', 'No inbox to triage by hand: the pin already says whose job it is.'],
            ['Alerts go to the people affected', 'Disaster alerts and advisories reach one zone, with the type labelled.'],
            ['Payroll in the same place', 'Worker pay is recorded in the system instead of an in-person pickup.'],
          ].map(([t, d]) => (
            <li key={t}><p className="font-display text-xl font-semibold">{t}</p><p className="mt-1 text-ink-2">{d}</p></li>
          ))}
        </ul>
        <InterestForm />
      </div>
    </section>
  )
}

/* ---------- Demo accounts ---------- */

export function DemoStrip() {
  const navigate = useNavigate()
  const { signIn } = useSession()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function go(email: string, password: string, role: string) {
    setBusy(role)
    setError(null)
    try {
      const u = await signIn(email, password)
      navigate(ROLE_HOME[u.role])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in. Try again.')
      setBusy(null)
    }
  }

  return (
    <section id="demo" className="relative isolate scroll-mt-16 overflow-hidden bg-brand-700 py-24 text-brand-50 md:py-32">
      <Rings className="absolute -right-24 -top-24 -z-10 size-[34rem] text-brand-100 opacity-20" pulse />
      <div className="mx-auto max-w-6xl px-5">
        <h2 className="max-w-[16ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.03em] text-white">Step into the demo as any of the three</h2>
        <p className="mt-5 max-w-[54ch] text-lg text-brand-100">One click signs you in with a fake account. Everything inside is sample data for Sta. Mesa, Manila.</p>
        <ul className="mt-12 divide-y divide-white/20 border-y border-white/20">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.role}>
              <button type="button" disabled={busy !== null} onClick={() => go(a.email, a.password, a.role)}
                className="group grid w-full items-center gap-2 px-2 py-6 text-left transition-colors hover:bg-white/10 disabled:opacity-60 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] md:gap-8 md:px-5">
                <span className="font-display text-3xl font-semibold text-white md:text-4xl">{ROLE_LABEL[a.role]}</span>
                <span className="text-brand-100">{a.blurb}</span>
                <span className="inline-flex items-center gap-2 font-semibold text-white">
                  {busy === a.role ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />Signing in</> : <>Open<ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="mt-4 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
    </section>
  )
}
