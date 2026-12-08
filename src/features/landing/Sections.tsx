import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BellRing, Loader2 } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { ContourArt } from '@/components/ContourArt'
import { buildSeed } from '@/data/seed'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'

/* ---------- The gap ---------- */

export function Gap() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 md:grid-cols-[1.05fr_1fr] md:gap-16 md:py-32">
      <div className="relative mx-auto aspect-[5/4] w-full max-w-lg">
        <figure className="absolute left-0 top-0 w-[68%] -rotate-2 rounded-md bg-surface p-2 pb-8 shadow-pop">
          <img src="/hazards/drainage-1.jpg" alt="A drain packed with plastic and leaves" width="640" height="480" loading="lazy" className="aspect-[4/3] w-full rounded-sm object-cover" />
          <figcaption className="absolute inset-x-0 bottom-2 px-3 text-xs text-ink-3">Seen by the whole street</figcaption>
        </figure>
        <figure className="absolute bottom-0 right-0 w-[60%] rotate-3 rounded-md bg-surface p-2 pb-8 shadow-pop">
          <img src="/hazards/flooding-1.jpg" alt="A flooded street" width="640" height="480" loading="lazy" className="aspect-[4/3] w-full rounded-sm object-cover" />
          <figcaption className="absolute inset-x-0 bottom-2 px-3 text-xs text-ink-3">Seen by the LGU after it floods</figcaption>
        </figure>
      </div>
      <div>
        <h2 className="text-[clamp(2rem,4.2vw,3.25rem)] font-bold">Residents see it first. The city hears last.</h2>
        <div className="mt-6 max-w-[58ch] space-y-4 text-lg text-ink-2">
          <p>
            A blocked drain is obvious to everyone who walks past it. To the LGU it stays invisible until someone phones in or the street goes under.
          </p>
          <p>
            So cleaning crews end up reacting to damage instead of responding to reports. SIGAW closes that gap: every report arrives with a photo, a pin, and the crew for that area already attached.
          </p>
        </div>
      </div>
    </section>
  )
}

/* ---------- How it works ---------- */

const STEPS: { status: ReportStatus; title: string; body: string }[] = [
  { status: 'pending', title: 'A neighbor reports it', body: 'Take a photo, drop a pin, pick what it is. The report is geotagged the moment it is filed.' },
  { status: 'assigned', title: 'It lands with the right crew', body: 'The pin decides the area, and the area decides the LGU team. An admin assigns a worker from that team.' },
  { status: 'in_progress', title: 'The worker acts', body: 'The assigned worker sees it in their queue, goes to the spot, and records what was done.' },
  { status: 'resolved', title: 'Proof closes it', body: 'A resolution photo and timestamp go on the record, and the resident who reported it is notified.' },
]

export function HowItWorks() {
  const list = useRef<HTMLOListElement>(null)
  const [fill, setFill] = useState(0)

  useEffect(() => {
    const el = list.current
    if (!el) return
    const on = () => {
      const r = el.getBoundingClientRect()
      const p = (window.innerHeight * 0.6 - r.top) / r.height
      setFill(Math.min(1, Math.max(0, p)))
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [])

  return (
    <section id="how" className="scroll-mt-4 bg-sunken/60 py-24 md:py-32">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-12 px-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-20">
        <div className="md:sticky md:top-16 md:self-start">
          <h2 className="text-[clamp(2rem,4.2vw,3.25rem)] font-bold">From a shout to a signed-off fix</h2>
          <p className="mt-6 max-w-[48ch] text-lg text-ink-2">
            One report, four statuses, nothing lost in between. Anyone can follow it from the first photo to the proof.
          </p>
        </div>
        <ol ref={list} className="relative space-y-12 pl-10">
          <span aria-hidden="true" className="absolute bottom-2 left-[11px] top-2 w-0.5 bg-line-strong" />
          <span aria-hidden="true" className="absolute left-[11px] top-2 w-0.5 origin-top bg-signal" style={{ height: 'calc(100% - 1rem)', transform: `scaleY(${fill})` }} />
          {STEPS.map((s, i) => (
            <li key={s.status} className="relative">
              <span
                aria-hidden="true"
                className={cn('absolute -left-10 top-1 grid size-6 place-items-center rounded-full border-2 bg-ground transition-colors duration-500', fill > (i + 0.2) / STEPS.length ? 'border-signal' : 'border-line-strong')}
              >
                <span className={cn('size-2 rounded-full transition-colors duration-500', fill > (i + 0.2) / STEPS.length ? 'bg-signal' : 'bg-line-strong')} />
              </span>
              <StatusBadge status={s.status} />
              <h3 className="mt-3 text-2xl font-semibold">{s.title}</h3>
              <p className="mt-2 max-w-[46ch] text-ink-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------- Roles ---------- */

const ROLES = [
  { key: 'citizen', tab: 'Citizen', img: '/landing/citizen.png', title: 'Report it and follow it', body: 'File a hazard with photos and a pin, track every status change, and read the alerts sent to your area.' },
  { key: 'worker', tab: 'Worker', img: '/landing/worker.png', title: 'Know where to go next', body: 'See the reports assigned to you, update progress, upload proof, and check payroll and payment history.' },
  { key: 'admin', tab: 'LGU admin', img: '/landing/admin.png', title: 'See the whole picture', body: 'Watch every area on one map, assign workers, send alerts, manage people, and run digital payroll.' },
] as const

export function Roles() {
  const [i, setI] = useState(0)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKey(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + ROLES.length) % ROLES.length
    setI(n)
    refs.current[n]?.focus()
  }

  return (
    <section id="roles" className="scroll-mt-4 relative isolate overflow-hidden bg-brand-800 py-24 text-brand-50 md:py-32">
      <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100 opacity-60" />
      <div className="mx-auto max-w-6xl px-5">
        <h2 className="max-w-[20ch] text-[clamp(2rem,4.2vw,3.25rem)] font-bold text-white">Three people, one shared record</h2>
        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
          <div role="tablist" aria-label="Who uses SIGAW" aria-orientation="vertical" onKeyDown={onKey} className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {ROLES.map((r, n) => (
              <button
                key={r.key}
                ref={(el) => { refs.current[n] = el }}
                role="tab"
                id={`role-tab-${r.key}`}
                aria-selected={i === n}
                aria-controls="role-panel"
                tabIndex={i === n ? 0 : -1}
                onClick={() => setI(n)}
                className={cn(
                  'shrink-0 rounded-lg px-4 py-3 text-left transition-colors lg:px-5 lg:py-4',
                  i === n ? 'bg-brand-50 text-ink' : 'text-brand-100 hover:bg-white/10',
                )}
              >
                <span className="block font-display text-lg font-semibold">{r.tab}</span>
                <span className={cn('mt-1 hidden text-sm lg:block', i === n ? 'text-ink-2' : 'text-brand-100')}>{r.title}</span>
              </button>
            ))}
          </div>
          <div id="role-panel" role="tabpanel" aria-labelledby={`role-tab-${ROLES[i].key}`}>
            <p className="mb-5 max-w-[56ch] text-lg text-brand-100">{ROLES[i].body}</p>
            <div className="overflow-hidden rounded-lg border border-white/20 bg-ground shadow-[0_30px_60px_-24px_rgb(0_0_0/0.6)]">
              <div className="flex items-center gap-1.5 border-b border-line bg-sunken px-3 py-2" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" />
                <span className="ml-3 truncate rounded bg-surface px-3 py-0.5 text-xs text-ink-3">sigaw.app/{ROLES[i].key === 'admin' ? 'admin' : ROLES[i].key}</span>
              </div>
              <img
                key={ROLES[i].key}
                src={ROLES[i].img}
                width="1700"
                height="1063"
                loading="lazy"
                alt={`The ${ROLES[i].tab} screen of the SIGAW demo app`}
                className="block h-auto w-full motion-safe:animate-[fade-in_0.4s_ease-out]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Alerts ---------- */

const ALERTS = [
  { tone: 'bg-danger-bg text-danger', type: 'Disaster alert', area: 'Old Sta. Mesa', text: 'Flood warning: heavy rain expected tonight. Move valuables up and avoid low streets.' },
  { tone: 'bg-st-pending-bg text-st-pending', type: 'Hazard', area: 'PUP and V. Mapa', text: 'Road partly closed on V. Mapa while crews clear a fallen tree. Use Magsaysay Blvd.' },
  { tone: 'bg-st-assigned-bg text-st-assigned', type: 'Advisory', area: 'Pureza and Magsaysay', text: 'Drainage declogging along Pureza this week. Please keep canals free of trash.' },
]

export function Alerts() {
  return (
    <section id="alerts" className="scroll-mt-4 mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 md:grid-cols-2 md:gap-20 md:py-32">
      <div>
        <h2 className="text-[clamp(2rem,4.2vw,3.25rem)] font-bold">When the rain is coming, the area hears first</h2>
        <div className="mt-6 max-w-[54ch] space-y-4 text-lg text-ink-2">
          <p>An admin sends an alert to one area. Everyone who lives there gets it in their notifications, with the type spelled out so a flood warning never looks like a schedule change.</p>
          <p className="text-base text-ink-3">In this demo, SMS and email delivery are simulated. Alerts show up inside the app.</p>
        </div>
      </div>
      <ul className="space-y-3">
        {ALERTS.map((a, n) => (
          <li
            key={a.type}
            className="rounded-lg border border-line bg-surface p-4 shadow-pop"
            style={{ marginLeft: `${n % 2 ? 1.5 : 0}rem`, marginRight: `${n % 2 ? 0 : 1.5}rem` }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', a.tone)}>
                <BellRing className="size-3.5" aria-hidden="true" />
                {a.type}
              </span>
              <span className="text-sm text-ink-3">for {a.area}</span>
            </div>
            <p className="mt-2.5">{a.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- Accountability ---------- */

export function Ledger() {
  const rows = useMemo(() => {
    const db = buildSeed(Date.UTC(2026, 11, 1))
    const byArea = db.areas.map((a) => {
      const rs = db.reports.filter((r) => r.area_id === a.area_id)
      return { name: a.area_name, total: rs.length, resolved: rs.filter((r) => r.status === 'resolved').length }
    })
    const created = new Map(db.reports.map((r) => [r.report_id, new Date(r.created_at).getTime()]))
    const hours = db.assignments
      .filter((x) => x.resolved_at && created.has(x.report_id))
      .map((x) => (new Date(x.resolved_at!).getTime() - created.get(x.report_id)!) / 36e5)
    const avg = hours.length ? Math.round(hours.reduce((s, h) => s + h, 0) / hours.length) : null
    return { byArea, avg, total: db.reports.length }
  }, [])

  return (
    <section className="bg-sunken/60 py-24 md:py-32">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-12 px-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-20">
        <div>
          <h2 className="text-[clamp(2rem,4.2vw,3.25rem)] font-bold">Every report leaves a record</h2>
          <div className="mt-6 max-w-[52ch] space-y-4 text-lg text-ink-2">
            <p>Who was assigned, what they did, when it was done, and a photo that shows it. Residents can check it. Admins can count it.</p>
            <p>The same system pays the workers who did the work, so payroll no longer means lining up in person to receive a salary.</p>
          </div>
        </div>
        <div>
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full min-w-[26rem] text-left">
              <caption className="border-b border-line px-5 py-3 text-left text-sm text-ink-2">
                What the demo database holds right now, by area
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
                <tr className="border-t border-line-strong bg-ground">
                  <th scope="row" className="px-5 py-3">All areas</th>
                  <td className="tnum px-3 py-3 text-right font-semibold">{rows.total}</td>
                  <td className="tnum px-3 py-3 text-right font-semibold text-st-resolved">{rows.byArea.reduce((s, r) => s + r.resolved, 0)}</td>
                  <td className="tnum px-5 py-3 text-right font-semibold">{rows.total - rows.byArea.reduce((s, r) => s + r.resolved, 0)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 max-w-[56ch] text-sm text-ink-3">
            Sample data generated for this demo. {rows.avg !== null && `Resolved sample reports took about ${rows.avg} hours from report to proof.`}
          </p>
        </div>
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
    <section id="demo" className="scroll-mt-4 relative isolate overflow-hidden bg-brand-700 py-24 text-brand-50 md:py-28">
      <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100 opacity-40" />
      <div className="mx-auto max-w-6xl px-5">
        <h2 className="max-w-[22ch] text-[clamp(2rem,4.2vw,3.25rem)] font-bold text-white">Step into the demo as any of the three</h2>
        <p className="mt-5 max-w-[56ch] text-lg text-brand-100">
          One click signs you in with a fake account. Everything inside is sample data for Sta. Mesa, Manila.
        </p>
        <div className="mt-10 grid gap-3 md:grid-cols-3">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.role}
              type="button"
              disabled={busy !== null}
              onClick={() => go(a.email, a.password, a.role)}
              className="group flex flex-col items-start rounded-lg bg-brand-50 p-5 text-left text-ink transition-transform hover:-translate-y-0.5 disabled:opacity-70"
            >
              <span className="font-display text-xl font-semibold">{ROLE_LABEL[a.role]}</span>
              <span className="mt-1.5 text-sm text-ink-2">{a.blurb}</span>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-700">
                {busy === a.role ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {busy === a.role ? 'Signing in' : `Open as ${ROLE_LABEL[a.role]}`}
                {busy !== a.role && <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
              </span>
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-4 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
    </section>
  )
}
