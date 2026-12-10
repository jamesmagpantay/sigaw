import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { ArrowRight, Camera, CircleCheck, Crosshair, Info, MapPin, Sparkles, TriangleAlert, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { SubmitResult } from '@/api/types'
import { useSession } from '@/store/session'
import { toDataUrl } from '@/components/PhotoUploader'
import { Logo } from '@/components/Logo'
import { Button, ButtonLink, fieldClass } from '@/components/ui'
import { ErrorState } from '@/components/states'
import { StatusBadge } from '@/components/StatusBadge'
import { AREAS, routeToArea } from '@/data/areas'
import { categoryColor } from '@/data/categories'
import { ALL_HAZARD_PHOTOS } from '@/data/hazardPhotos'
import { cn } from '@/lib/cn'
import type { ReportMapContext } from './reportContext'

const bar = 'absolute z-20 rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/**
 * Map-first report form. The map behind it is the form: move it until the pin sits on the hazard,
 * then pick a type, optionally add a photo and a note, and confirm.
 */
export default function ReportComposer() {
  const user = useSession((s) => s.user)!
  const nav = useNavigate()
  const categories = useQuery(() => api.listCategories())
  const { pin, setPicking, focusOn } = useOutletContext<ReportMapContext>()
  const [categoryId, setCategoryId] = useState('')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [locMsg, setLocMsg] = useState<string | null>(null)
  const [done, setDone] = useState<SubmitResult | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // While this screen is open, the map keeps a pin at its center.
  useEffect(() => { setPicking(!done); return () => setPicking(false) }, [done, setPicking])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') nav('/citizen') }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nav])
  useEffect(() => { if (done) titleRef.current?.focus({ preventScroll: true }) }, [done])

  const area = pin ? AREAS.find((a) => a.area_id === routeToArea(pin.lat, pin.lng)) : null
  const chosen = categories.data?.find((c) => c.category_id === categoryId)
  const ready = !!pin && !!area && !!categoryId

  function locate() {
    setLocating(true); setLocMsg(null)
    const fail = (t: string) => { setLocating(false); setLocMsg(t) }
    if (!('geolocation' in navigator)) return fail('This browser cannot share a location. Move the map instead.')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        focusOn({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) })
      },
      () => fail('Location is blocked or unavailable. Move the map instead.'),
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  async function addFile(f: File | undefined) {
    if (!f) return
    if (!f.type.startsWith('image/')) { setError('Only image files can be attached.'); return }
    try { setPhoto(await toDataUrl(f)); setError(null) } catch { setError('That photo could not be read. Try a different file.') }
    if (file.current) file.current.value = ''
  }

  async function submit() {
    if (!pin || !ready) return
    setBusy(true); setError(null)
    try {
      const text = note.trim() || `${chosen?.name ?? 'Hazard'} reported from the map.`
      setDone(await api.createReport({ user_id: user.user_id, category_id: categoryId, description: text, latitude: pin.lat, longitude: pin.lng, photos: photo ? [photo] : [] }))
    } catch { setError('The report was not sent. Check your connection and try again.'); setBusy(false) }
  }

  if (done) {
    const { report, merged } = done
    return (
      <section role="dialog" aria-labelledby="done-title" className={cn(bar, 'left-3 right-3 top-20 mx-auto max-w-md p-5 text-center sm:left-1/2 sm:right-auto sm:w-[28rem] sm:-translate-x-1/2 lg:left-1/2')}>
        <CircleCheck className="mx-auto size-11 text-st-resolved" strokeWidth={1.5} aria-hidden="true" />
        <h2 id="done-title" ref={titleRef} tabIndex={-1} className="mt-2 text-xl outline-none">{merged ? 'Added to an existing report' : 'Report sent'}</h2>
        {merged ? (
          <p className="mx-auto mt-2 text-ink-2">
            This hazard was already reported within 50 meters, so your report joined it instead of creating a duplicate pin. It now has <strong className="text-ink">{report.report_count} reports</strong>, and its impact area grows.
          </p>
        ) : (
          <p className="mx-auto mt-2 text-ink-2">
            It was routed to <strong className="text-ink">{report.area?.lgu_name}</strong> for <strong className="text-ink">{report.area?.area_name}</strong>. A worker will be assigned and you will be notified.
          </p>
        )}
        <div className="mt-4 rounded-lg border border-line bg-ground p-3.5 text-left">
          <div className="flex items-center justify-between gap-3"><p className="font-semibold">{report.category.name}</p><StatusBadge status={report.status} /></div>
          <p className="mt-1 text-sm text-ink-2">{report.description}</p>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <ButtonLink to={`/citizen/reports/${report.report_id}`}>Track this report</ButtonLink>
          <ButtonLink to="/citizen" variant="quiet">Back to map</ButtonLink>
        </div>
      </section>
    )
  }

  return (
    <>
      <header className={cn(bar, 'left-3 right-3 top-3 flex items-center gap-4 px-4 py-3 md:left-4 md:right-4')}>
        <Logo className="hidden h-8 sm:block" />
        <div className="min-w-0 sm:border-l sm:border-line sm:pl-4">
          <h2 ref={titleRef} className="text-base font-bold leading-tight">Reporting hazard</h2>
          <p className="flex items-center gap-1.5 text-xs text-ink-2">1. Pin location <ArrowRight className="size-3" aria-hidden="true" /> 2. Quick snap and note</p>
        </div>
        <p className="ml-1 hidden items-center gap-2 rounded-md border border-brand-600/25 bg-brand-50 px-3 py-2 text-sm text-brand-700 md:flex">
          <Info className="size-4 shrink-0" aria-hidden="true" />Focus on the map. Move the map to position the pin directly on the hazard.
        </p>
        <Link to="/citizen" aria-label="Cancel report" title="Cancel (Esc)" className="ml-auto grid size-9 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-sunken"><X className="size-5" aria-hidden="true" /></Link>
      </header>

      <section aria-label="Report details" className={cn(bar, 'bottom-3 left-3 right-3 grid max-h-[46dvh] lg:max-h-[55dvh] lg:bottom-4 lg:left-[17.5rem] lg:right-4 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,13rem)_minmax(0,1fr)_auto] lg:items-start')}>
        <div aria-live="polite">
          {!pin ? <p className="flex items-center gap-2 text-sm text-ink-2"><MapPin className="size-4" aria-hidden="true" />Finding the pin spot</p>
            : area ? <p className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" /><span><strong className="block">{area.area_name}</strong><span className="block text-ink-2">{area.lgu_name}</span><span className="tnum block text-xs text-ink-3">{pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</span></span></p>
            : <p className="flex items-start gap-2 text-sm text-signal-ink"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Outside the demo zones. Move the map so the pin is inside a dashed zone.</p>}
          <Button type="button" variant="quiet" onClick={locate} loading={locating} className="mt-2 h-9 px-3 text-sm"><Crosshair className="size-4" aria-hidden="true" />Use my location</Button>
          {locMsg && <p role="status" className="mt-1.5 text-xs text-ink-2">{locMsg}</p>}
        </div>

        <div>
          <input ref={file} type="file" accept="image/*" capture="environment" aria-label="Choose a photo" className="sr-only" tabIndex={-1} onChange={(e) => addFile(e.target.files?.[0])} />
          {photo ? (
            <div className="relative h-20 overflow-hidden rounded-md border border-line">
              <img src={photo} alt="Attached hazard" className="size-full object-cover" />
              <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink"><X className="size-4" aria-hidden="true" /></button>
            </div>
          ) : (
            <button type="button" onClick={() => file.current?.click()} className="flex h-20 w-full items-center gap-3 rounded-md border-2 border-dashed border-line-strong px-3 text-left text-sm hover:border-brand-600 hover:bg-brand-50">
              <Camera className="size-7 shrink-0 text-ink-2" strokeWidth={1.5} aria-hidden="true" />
              <span><strong className="block">Snap or add photo</strong><span className="text-xs text-ink-3">(optional)</span></span>
            </button>
          )}
          {!photo && <button type="button" onClick={() => setPhoto(ALL_HAZARD_PHOTOS[Math.floor(Math.random() * ALL_HAZARD_PHOTOS.length)])} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"><Sparkles className="size-3.5" aria-hidden="true" />Use a sample photo</button>}
        </div>

        <div className="min-w-0">
          <p id="type-label" className="mb-1.5 text-sm font-semibold">Hazard type</p>
          {categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : (
            <div role="radiogroup" aria-labelledby="type-label" className="flex flex-wrap gap-1.5">
              {(categories.data ?? []).map((c) => {
                const on = categoryId === c.category_id
                return (
                  <button key={c.category_id} type="button" role="radio" aria-checked={on} onClick={() => setCategoryId(c.category_id)} title={c.description ?? undefined}
                    className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface hover:bg-sunken')}>
                    <span className="size-2.5 rounded-full ring-2 ring-white/70" style={{ background: categoryColor(c.category_id) }} aria-hidden="true" />{c.name}
                  </button>
                )
              })}
            </div>
          )}
          <label htmlFor="note" className="sr-only">Note (optional)</label>
          <input id="note" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Add a short note (optional)" className={cn(fieldClass, 'mt-2.5 h-9')} />
        </div>

        <div className="flex flex-col items-stretch gap-1.5 lg:w-52">
          <Button variant="signal" disabled={!ready} loading={busy} onClick={submit} className="h-11">{busy ? 'Sending' : <>Confirm and report<ArrowRight className="size-4" aria-hidden="true" /></>}</Button>
          <Link to="/citizen" className="text-center text-xs text-ink-2 hover:underline">Cancel [Esc]</Link>
          {!ready && <p className="text-center text-xs text-ink-3">{!categoryId ? 'Pick a hazard type to continue.' : 'Place the pin inside a zone.'}</p>}
        </div>
        {error && <div className="lg:col-span-4"><ErrorState message={error} /></div>}
      </section>
    </>
  )
}
