import { useEffect, useRef, useState } from 'react'
import { StatusBadge } from '@/components/StatusBadge'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'
import { AdminPanel, BASE_ROWS, Phone, Rings, type PhoneView, type Row } from './Parts'

const STEPS: { who: string; title: string; body: string; status: ReportStatus; view: PhoneView }[] = [
  { who: 'Citizen', title: 'A neighbor reports it', body: 'The resident adds a photo, a pin and a category. The report is geotagged when it is filed, so nobody needs to know which office to call.', status: 'pending', view: 'report' },
  { who: 'LGU admin', title: 'It lands with the right crew', body: 'The pin decides the area, and the area decides the LGU team. The admin sees the photo and the exact spot, then assigns a worker.', status: 'assigned', view: 'sent' },
  { who: 'Worker', title: 'The worker acts', body: 'The worker finds the report in their queue, goes to the location and records what was done. The status updates for everyone following it.', status: 'in_progress', view: 'worker' },
  { who: 'Citizen and LGU', title: 'Proof closes it', body: 'The worker uploads a resolution photo, and the time goes on the record. The resident who reported it is notified.', status: 'resolved', view: 'resolved' },
]

function rowsFor(step: number): Row[] {
  if (step === 0) return BASE_ROWS
  const f: Row = { id: 'f', cat: 'Clogged drainage', area: 'Old Sta. Mesa', status: STEPS[step].status, when: step === 1 ? 'just now' : 'today', fresh: step === 1 }
  return [f, ...BASE_ROWS.slice(0, 3)]
}

export function Story() {
  const sec = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = sec.current
        if (!el || window.innerWidth < 1024) return
        const r = el.getBoundingClientRect()
        const p = Math.min(0.999, Math.max(0, -r.top / (r.height - window.innerHeight)))
        setStep(Math.floor(p * STEPS.length))
      })
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [])

  function jump(i: number) {
    const el = sec.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + ((i + 0.5) / STEPS.length) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' })
  }

  return (
    <section id="how" ref={sec} className="relative scroll-mt-16 bg-brand-800 text-brand-50 lg:h-[340vh]">
      {/* Desktop: one pinned stage that changes with scroll */}
      <div className="sticky top-0 hidden h-dvh overflow-hidden lg:block">
        <Rings className="absolute -right-40 top-1/2 size-[56rem] -translate-y-1/2 text-brand-100 opacity-15" pulse />
        <div className="relative mx-auto grid h-full max-w-6xl grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-center gap-16 px-5">
          <div>
            <h2 className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.05] text-white">Follow one report from the street to the proof photo</h2>
            <ol className="mt-9 space-y-1">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <button type="button" onClick={() => jump(i)} aria-current={i === step ? 'step' : undefined}
                    className={cn('w-full rounded-lg px-4 py-3 text-left transition-[background-color,opacity] duration-500', i === step ? 'bg-white/10' : 'opacity-55 hover:opacity-90')}>
                    <span className="flex items-center gap-3">
                      <StatusBadge status={s.status} />
                      <span className="text-sm text-brand-100">{s.who}</span>
                    </span>
                    <span className="mt-1.5 block font-display text-xl font-semibold text-white">{s.title}</span>
                    <span className={cn('grid transition-[grid-template-rows] duration-500', i === step ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                      <span className="overflow-hidden"><span className="mt-1.5 block max-w-[44ch] text-brand-100">{s.body}</span></span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative h-[34rem]" aria-hidden="true">
            <AdminPanel rows={rowsFor(step)} title="Reports, City of Manila" className="absolute right-0 top-6 w-[20rem]" />
            <Phone view={STEPS[step].view} status={STEPS[step].status} className="absolute bottom-0 left-2 scale-[0.85] origin-bottom-left" />
          </div>
        </div>
      </div>

      {/* Tablet and phone: each step carries its own device */}
      <div className="mx-auto max-w-2xl px-5 py-20 lg:hidden">
        <h2 className="text-[clamp(2rem,7vw,3rem)] font-bold leading-[1.05] text-white">Follow one report from the street to the proof photo</h2>
        <ol className="mt-12 space-y-16">
          {STEPS.map((s) => (
            <li key={s.title}>
              <div className="flex items-center gap-3"><StatusBadge status={s.status} /><span className="text-sm text-brand-100">{s.who}</span></div>
              <h3 className="mt-2 text-2xl font-semibold text-white">{s.title}</h3>
              <p className="mt-2 text-brand-100">{s.body}</p>
              <div className="mt-6 flex justify-center" aria-hidden="true"><Phone view={s.view} status={s.status} /></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
