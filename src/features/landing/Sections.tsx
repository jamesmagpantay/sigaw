import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BellRing, Check, Loader2 } from 'lucide-react'
import { buildSeed } from '@/data/seed'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { fieldClass } from '@/components/ui'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import { Duotone, LoopVideo } from './Parts'
import { MapBase } from './HeroMap'
import { ZONES } from './zones'

/* ---------- The gap ---------- */

export function Gap() {
  return (
    <section>
      <div className="relative h-[78svh] max-h-[52rem] min-h-[30rem] overflow-hidden bg-brand-800">
        <img src="/landing/gap-loop-poster.jpg" alt="Aerial view of dense Manila neighbourhoods along the Pasig River, with towers behind" width="1600" height="900" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
        <LoopVideo sources={[{ src: '/landing/gap-loop.mp4', type: 'video/mp4' }, { src: '/landing/gap-loop.webm', type: 'video/webm' }]} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-[40rem] bg-brand-800 p-7 text-white md:p-10">
              <h2 className="text-balance text-[clamp(2rem,4.2vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.02em]">
                Everyone on the street sees the blocked drain. The LGU hears when the street floods.
              </h2>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-12 md:gap-16 md:py-28">
        <Duotone natural src="/landing/hazard-garbage.jpg" alt="Garbage heaped along a roadside rail and drain edge" className="aspect-[4/3] rounded-xl shadow-pop md:col-span-5" />
        <div className="space-y-6 md:col-span-7">
          <p className="max-w-[30ch] text-balance text-3xl font-semibold leading-tight tracking-[-0.01em] md:text-4xl">
            Most LGUs learn about a hazard from a phone call or a flooded street, after the damage is done.
          </p>
          <p className="max-w-[52ch] text-lg leading-relaxed text-ink-2">
            Crews end up cleaning up instead of responding. A SIGAW report arrives with a photo, a pin and the responsible crew already attached.
          </p>
          <p className="text-sm text-ink-3">Sample photos.</p>
        </div>
      </div>
    </section>
  )
}

/* ---------- Alerts ---------- */

const NOTES = [
  { tone: 'text-danger', type: 'Disaster alert', text: 'Flood warning: heavy rain expected tonight. Move valuables up and avoid low streets.' },
  { tone: 'text-signal-ink', type: 'Hazard', text: 'Road partly closed while crews clear a fallen tree.' },
  { tone: 'text-st-assigned', type: 'Advisory', text: 'Drainage declogging this week. Keep canals free of trash.' },
]

export function Alerts() {
  const [zone, setZone] = useState<(typeof ZONES)[number]>(ZONES[2])
  return (
    <section id="alerts" className="scroll-mt-16 bg-brand-50"><div className="mx-auto grid max-w-6xl scroll-mt-16 grid-cols-[minmax(0,1fr)] items-center gap-14 px-5 py-24 md:grid-cols-2 md:gap-20 md:py-36">
      <div>
        <h2 className="text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.02em]">Send an alert to one zone, not the whole city</h2>
        <div className="mt-8 max-w-[52ch] space-y-5 text-lg leading-relaxed text-ink-2">
          <p>An admin picks an area and sends the alert. Only residents there see it.</p>
          <p className="text-base text-ink-3">Demo: alerts appear in the app only.</p>
        </div>
        <figure className="mt-10 max-w-md overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="relative">
            <svg viewBox="0 0 640 520" className="block h-auto w-full" role="img" aria-label={`Map of four zones in Sta. Mesa. The alert covers ${zone.id} only.`}>
              <MapBase active={zone.id} />
              <g fill="var(--color-ground)" fillOpacity="0.62">
                {ZONES.filter((z) => z.id !== zone.id).map((z) => <rect key={z.id} x={z.x} y={z.y} width="320" height="260" />)}
              </g>
              <g key={zone.id} transform={`translate(${zone.x} ${zone.y})`}>
                <rect x="1.5" y="1.5" width="317" height="257" fill="none" stroke="var(--color-brand-600)" strokeWidth="3" />
                <g fill="none" stroke="var(--color-brand-600)" strokeWidth="3">
                  {[0, 0.6, 1.2].map((d) => <circle key={d} className="pin-ripple" cx="160" cy="130" r="24" style={{ animationDelay: `${d}s` }} />)}
                </g>
                <circle cx="160" cy="130" r="22" fill="var(--color-signal)" stroke="var(--color-brand-800)" strokeWidth="3" />
                <path d="M160 118a8 8 0 0 0-8 8v6l-3 5h22l-3-5v-6a8 8 0 0 0-8-8Zm-3 22a3 3 0 0 0 6 0Z" fill="var(--color-brand-800)" />
              </g>
            </svg>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
              {ZONES.map((z) => (
                <button key={z.id} type="button" onClick={() => setZone(z)} aria-pressed={z.id === zone.id} aria-label={`Send the alert to ${z.id}`}
                  className="cursor-pointer rounded-none outline-offset-[-4px] focus-visible:bg-brand-600/10" />
              ))}
            </div>
          </div>
          <figcaption className="border-t border-line px-4 py-3 text-lg font-semibold" aria-live="polite">Sent to {zone.id} only <span className="font-normal text-ink-3">· tap a zone</span></figcaption>
        </figure>
      </div>

      <div className="relative mx-auto w-[18rem] shrink-0 rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-[0_30px_50px_-20px_rgb(0_0_0/0.55)]">
        <div className="relative h-[33rem] overflow-hidden rounded-[1.8rem] bg-ground text-ink">
          <div className="mx-auto mt-2 h-4 w-20 rounded-full bg-ink" aria-hidden="true" />
          <div className="px-4 pb-4 pt-3">
            <p className="font-display text-base font-semibold">Notifications</p>
            <p className="text-xs text-ink-3">{zone.id}</p>
            <ul key={zone.id} className="mt-3 space-y-2.5">
              {NOTES.map((n, i) => (
                <li key={n.type} className="rounded-lg border border-line bg-surface p-3 motion-safe:animate-[row-in_0.7s_var(--ease-out-expo)_both]" style={{ animationDelay: `${0.3 + i * 0.5}s` }}>
                  <p className={cn('flex items-center gap-1.5 text-xs font-semibold', n.tone)}><BellRing className="size-3.5" aria-hidden="true" />{n.type}</p>
                  <p className="mt-1 text-sm leading-snug">{n.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div></section>
  )
}

/* ---------- Accountability ---------- */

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
    <div className="mt-24 overflow-x-auto rounded-xl border-2 border-ink bg-surface shadow-pop">
      <table className="w-full min-w-[32rem] text-left">
        <caption className="border-b border-line px-6 py-4 text-left text-base text-ink-2">
          What the demo database holds right now. Sample data{rows.avg !== null && <>, resolved reports took about <b className="text-ink">{rows.avg} hours</b> from report to proof</>}.
        </caption>
        <thead>
          <tr className="bg-brand-800 text-base text-white">
            <th scope="col" className="px-6 py-4 font-semibold">Area</th>
            <th scope="col" className="px-4 py-4 text-right font-semibold">Reports</th>
            <th scope="col" className="px-4 py-4 text-right font-semibold">Resolved</th>
            <th scope="col" className="px-6 py-4 text-right font-semibold">Still open</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.byArea.map((r) => (
            <tr key={r.name}>
              <th scope="row" className="px-6 py-5 text-xl font-semibold">{r.name}</th>
              <td className="tnum px-4 py-5 text-right text-2xl font-semibold">{r.total}</td>
              <td className="tnum bg-brand-50 px-4 py-5 text-right text-2xl font-bold text-st-resolved">{r.resolved}</td>
              <td className="tnum px-6 py-5 text-right text-2xl font-semibold">{r.total - r.resolved}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-signal font-bold text-ink">
            <th scope="row" className="px-6 py-5 text-xl">All areas</th>
            <td className="tnum px-4 py-5 text-right text-3xl">{rows.total}</td>
            <td className="tnum px-4 py-5 text-right text-3xl">{resolved}</td>
            <td className="tnum px-6 py-5 text-right text-3xl">{rows.total - resolved}</td>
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
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-20">
          <div>
            <h2 className="text-balance text-[clamp(2.2rem,5vw,4rem)] font-bold leading-[1.02] tracking-[-0.02em]">Each report keeps its own record</h2>
            <p className="mt-6 max-w-[40ch] text-lg leading-relaxed text-ink-2">Workers are paid through SIGAW too, so nobody collects a salary in person.</p>
            <Duotone natural src="/landing/crew-gutter.jpg" alt="A street worker in a reflective vest sweeping debris out of a roadside gutter" className="mt-10 aspect-[4/3] rounded-xl shadow-pop" />
            <p className="mt-3 text-sm text-ink-3">Sample photo.</p>
          </div>
          <ol>
            {RECORD.map(([t, d]) => (
              <li key={t} className="flex gap-5 border-t border-line-strong/70 py-7 first:border-t-0 first:pt-0">
                <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Check className="size-4" strokeWidth={3} aria-hidden="true" /></span>
                <span className="space-y-1.5"><span className="block text-xl font-semibold leading-snug">{t}</span><span className="block text-lg leading-snug text-ink-2">{d}</span></span>
              </li>
            ))}
          </ol>
        </div>
        <Ledger />
      </div>
    </section>
  )
}

/* ---------- For LGUs ---------- */

const FLOW = [
  ['A pin', 'The report carries its exact location.'],
  ['An area', 'The location decides the zone.'],
  ['An LGU crew', 'Each zone has a team responsible for it.'],
  ['A worker', 'An admin assigns one person, and the work is recorded.'],
]

const KEY = 'sigaw.lgu-interest.v1'

export function InterestForm() {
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
        <p className="font-display text-xl font-semibold">Details saved.</p>
        <p className="mt-2 text-ink-2">This is a student demo. Your details stay in this browser and are not sent to anyone.</p>
      </div>
    )
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-line bg-surface p-6 shadow-pop">
      <div>
        <h3 className="font-display text-xl font-semibold">Is your LGU interested?</h3>
        <p className="mt-1 text-sm text-ink-2">Leave your office and a contact. This demo keeps it on your device only.</p>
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
          <input id="mail" name="email" type="email" inputMode="email" required autoComplete="email" spellCheck={false} className={cn(fieldClass, 'h-11')} />
        </div>
      </div>
      <div>
        <label htmlFor="note" className="mb-1.5 block text-sm font-medium">What would you want it to handle? <span className="text-ink-3">(optional)</span></label>
        <textarea id="note" name="note" rows={3} className={cn(fieldClass, 'py-2.5')} />
      </div>
      <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
        Send details <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </form>
  )
}

export function ForLgus() {
  return (
    <section id="lgu" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-24 md:py-32">
      <h2 className="max-w-[18ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.02em]">What the LGU gets</h2>
      <p className="mt-6 max-w-[56ch] text-lg text-ink-2">
        Every report reaches the right crew without anyone sorting an inbox.
      </p>
      <Duotone natural src="/landing/crew-sweepers.jpg" alt="Four street crew members in reflective vests on a Manila sidewalk" className="mt-14 aspect-[21/9] rounded-xl shadow-pop [&_img]:object-[50%_30%]" />
      <ol className="mt-16 grid gap-0 md:grid-cols-4">
        {FLOW.map(([t, d], i) => (
          <li key={t} className="relative border-t-2 border-brand-600 pb-8 pr-6 pt-5 md:pb-0">
            <span className="absolute -top-[7px] left-0 size-3 rounded-full bg-signal ring-2 ring-brand-600" aria-hidden="true" />
            <p className="font-display text-2xl font-semibold">{t}</p>
            <p className="mt-1.5 text-ink-2">{d}</p>
            {i < FLOW.length - 1 && <span className="sr-only">leads to</span>}
          </li>
        ))}
      </ol>
      <div className="mt-24 grid items-start gap-14 md:grid-cols-2 md:gap-20">
        <ul className="space-y-8">
          {[
            ['Reports sorted by area', 'The pin names the responsible crew. Nobody triages by hand.'],
            ['Alerts for one zone', 'Send a flood warning or an advisory to the residents it affects.'],
            ['Payroll in the same system', 'Worker pay is recorded in SIGAW, not handed out in person.'],
          ].map(([t, d]) => (
            <li key={t}><p className="font-display text-xl font-semibold">{t}</p><p className="mt-1.5 text-ink-2">{d}</p></li>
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
      <div className="mx-auto max-w-6xl px-5">
        <h2 className="max-w-[16ch] text-[clamp(2.2rem,5vw,4.25rem)] font-bold leading-[1] tracking-[-0.02em] text-white">Try the demo as a citizen, worker or admin</h2>
        <p className="mt-5 max-w-[54ch] text-lg text-brand-100">One click signs you in with a fake account. Everything inside is sample data for Sta.&nbsp;Mesa, Manila.</p>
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
