import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CircleCheck, Crosshair, MapPin, TriangleAlert, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { SubmitResult } from '@/api/types'
import { useSession } from '@/store/session'
import { PhotoUploader } from '@/components/PhotoUploader'
import type { LatLng, ReportMapContext } from './reportContext'
import { Button, ButtonLink, fieldClass } from '@/components/ui'
import { ErrorState } from '@/components/states'
import { StatusBadge } from '@/components/StatusBadge'
import { AREAS, routeToArea } from '@/data/areas'
import { categoryColor } from '@/data/categories'
import { ALL_HAZARD_PHOTOS } from '@/data/hazardPhotos'
import { cn } from '@/lib/cn'

const STEPS = ['Photos', 'Details', 'Location'] as const

/** Step 3: the pin is placed on the 3D map behind the popup (clicking it, dragging the pin, or "Use my location"). */
function LocationStep({ pin, setPin, focusOn }: Pick<ReportMapContext, 'pin' | 'setPin' | 'focusOn'>) {
  const [msg, setMsg] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const area = pin ? AREAS.find((a) => a.area_id === routeToArea(pin.lat, pin.lng)) : null

  function locate() {
    setLocating(true); setMsg(null)
    if (!navigator.geolocation) { setLocating(false); setMsg('Your browser can’t share a location. Click the map to drop a pin instead.'); return }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const p: LatLng = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }
        setPin(p); focusOn(p)
        if (!routeToArea(p.lat, p.lng)) setMsg('Your location is outside the Sta. Mesa demo zones. Click the map inside a dashed zone to place the pin.')
      },
      () => { setLocating(false); setMsg('Location is blocked or unavailable. Click the map to drop a pin instead.') },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <fieldset>
      <legend className="mb-1 font-display text-lg font-semibold">Where is it?</legend>
      <p className="mb-4 text-sm text-ink-2">Click the spot on the map behind this window to drop the pin. Drag the pin to fine-tune it.</p>
      <div className="rounded-md border border-line bg-ground p-3.5 text-sm" aria-live="polite">
        {!pin ? <p className="flex items-center gap-2 text-ink-2"><MapPin className="size-4 shrink-0" aria-hidden="true" />No pin yet</p>
          : area ? <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" /><span>Goes to <strong>{area.lgu_name}</strong>, {area.area_name}<span className="tnum mt-0.5 block text-xs text-ink-3">{pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</span></span></p>
          : <p className="flex items-start gap-2 text-signal-ink"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />This spot is outside the demo zones, so no LGU can receive it. Move the pin inside a dashed zone.</p>}
      </div>
      <Button type="button" variant="quiet" onClick={locate} loading={locating} className="mt-3"><Crosshair className="size-4" aria-hidden="true" />Use my location</Button>
      {msg && <p role="status" className="mt-2 text-sm text-ink-2">{msg}</p>}
    </fieldset>
  )
}

// Top-center popup over the map (Google Maps style). On large screens it centers in the space left of the reports panel.
const SHELL = 'absolute left-3 right-3 top-3 z-20 flex max-h-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-pop sm:left-1/2 sm:right-auto sm:w-[min(34rem,calc(100%-1.5rem))] sm:-translate-x-1/2 lg:left-[calc((100%-25rem)/2)] lg:w-[min(34rem,calc(100%-27rem))] lg:min-w-[22rem]'

function Popup({ title, subtitle, titleRef, children, footer }: {
  title: string; subtitle?: string; titleRef: React.RefObject<HTMLHeadingElement | null>; children: ReactNode; footer?: ReactNode
}) {
  return (
    <section role="dialog" aria-labelledby="report-title" className={SHELL}>
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 id="report-title" ref={titleRef} tabIndex={-1} className="text-xl outline-none">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
        </div>
        <Link to="/citizen" aria-label="Close" title="Close" className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-sunken">
          <X className="size-5" aria-hidden="true" />
        </Link>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      {footer && <footer className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">{footer}</footer>}
    </section>
  )
}

export default function ReportWizard() {
  const user = useSession((s) => s.user)!
  const categories = useQuery(() => api.listCategories())
  const [step, setStep] = useState(0)
  const [photos, setPhotos] = useState<string[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const { pin: pos, setPin: setPos, setPicking, focusOn } = useOutletContext<ReportMapContext>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<SubmitResult | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // Move focus into the popup when it opens.
  useEffect(() => { titleRef.current?.focus({ preventScroll: true }) }, [])
  // The map accepts pin clicks only on the Location step; closing the popup clears the draft pin.
  useEffect(() => { setPicking(step === 2); return () => setPicking(false) }, [step, setPicking])
  useEffect(() => () => setPos(null), [setPos])

  const area = pos ? AREAS.find((a) => a.area_id === routeToArea(pos.lat, pos.lng)) : null
  const valid = [photos.length > 0, !!categoryId && description.trim().length >= 10, !!pos && !!area]

  async function submit() {
    if (!pos) return
    setBusy(true); setError(null)
    try {
      const created = await api.createReport({ user_id: user.user_id, category_id: categoryId, description: description.trim(), latitude: pos.lat, longitude: pos.lng, photos })
      setPos(null)
      setDone(created)
    } catch { setError('The report was not sent. Check your connection and try again.'); setBusy(false) }
  }

  if (done) {
    const { report, merged } = done
    return (
      <Popup title={merged ? 'Added to an existing report' : 'Report sent'} titleRef={titleRef}>
        <div className="text-center">
          <CircleCheck className="mx-auto size-11 text-st-resolved" strokeWidth={1.5} aria-hidden="true" />
          {merged ? (
            <p className="mx-auto mt-3 max-w-md text-ink-2">
              This hazard was already reported within 50 meters, so your photo and note were added to that report instead of creating a duplicate pin. It now has <strong className="text-ink">{report.report_count} reports</strong>, which raises its priority.
            </p>
          ) : (
            <p className="mx-auto mt-3 max-w-md text-ink-2">
              It was routed to <strong className="text-ink">{report.area?.lgu_name}</strong> for <strong className="text-ink">{report.area?.area_name}</strong>. A worker will be assigned and you will be notified.
            </p>
          )}
          <div className="mt-4 rounded-lg border border-line bg-ground p-4 text-left">
            <div className="flex items-center justify-between gap-3"><p className="font-semibold">{report.category.name}</p><StatusBadge status={report.status} /></div>
            <p className="mt-1 text-ink-2">{report.description}</p>
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <ButtonLink to={`/citizen/reports/${report.report_id}`}>Track this report</ButtonLink>
            <ButtonLink to="/citizen" variant="quiet">Back to map</ButtonLink>
          </div>
        </div>
      </Popup>
    )
  }

  return (
    <Popup
      title="Report a hazard"
      subtitle="Three quick steps. It goes to the LGU crew responsible for the spot you pin."
      titleRef={titleRef}
      footer={<>
        {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" aria-hidden="true" />Back</Button>
          : <Link to="/citizen" className="text-sm font-medium text-ink-2 underline-offset-2 hover:underline">Cancel</Link>}
        {step < 2
          ? <Button disabled={!valid[step]} onClick={() => setStep(step + 1)}>Continue<ArrowRight className="size-4" aria-hidden="true" /></Button>
          : <Button variant="signal" disabled={!valid[2] || !valid[0] || !valid[1]} loading={busy} onClick={submit}>{busy ? 'Sending' : 'Send report'}</Button>}
      </>}
    >
      <ol className="mb-5 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === step ? 'step' : undefined}>
            <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold', i < step ? 'bg-brand-600 text-white' : i === step ? 'border-2 border-brand-600 text-brand-700' : 'border-2 border-line-strong text-ink-3')}>
              {i < step ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn('text-sm font-medium', i > step && 'text-ink-3')}>{label}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line-strong" aria-hidden="true" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <fieldset>
          <legend className="mb-3 font-display text-lg font-semibold">Add photos of the hazard</legend>
          <PhotoUploader value={photos} onChange={setPhotos} sample={() => ALL_HAZARD_PHOTOS[(photos.length * 5 + description.length) % ALL_HAZARD_PHOTOS.length]} />
        </fieldset>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <fieldset>
            <legend className="mb-3 font-display text-lg font-semibold">What kind of hazard is it?</legend>
            {categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : (
              <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
                {(categories.data ?? []).map((c) => {
                  const on = categoryId === c.category_id
                  return (
                    <button key={c.category_id} type="button" role="radio" aria-checked={on} onClick={() => setCategoryId(c.category_id)}
                      className={cn('flex items-start gap-3 rounded-md border p-3 text-left transition-colors hover:bg-sunken', on ? 'border-brand-600 bg-brand-50 hover:bg-brand-50' : 'border-line')}>
                      <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: categoryColor(c.category_id) }} aria-hidden="true" />
                      <span><span className="block text-sm font-semibold">{c.name}</span><span className="block text-sm text-ink-2">{c.description}</span></span>
                    </button>
                  )
                })}
              </div>
            )}
          </fieldset>
          <div>
            <label htmlFor="desc" className="mb-1.5 block font-display text-lg font-semibold">What do you see?</label>
            <textarea autoComplete="off" id="desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={400}
              placeholder="e.g. Barado ang kanal sa tapat ng sari-sari store, malapit sa basketball court…"
              className={cn(fieldClass, 'py-2.5')} />
            <p className="mt-1 text-sm text-ink-3"><span className="tnum">{description.trim().length}</span>/400 · at least 10 characters</p>
          </div>
        </div>
      )}

      {step === 2 && <LocationStep pin={pos} setPin={setPos} focusOn={focusOn} />}

      {error && <div className="mt-4"><ErrorState message={error} /></div>}
    </Popup>
  )
}
