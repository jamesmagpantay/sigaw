import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Camera, CircleCheck, CircleDot, Crosshair, Droplet, Flame, Lightbulb, Plus, Sprout, Tag, Trash2, TreePine, TriangleAlert, Waves, X, Zap, type LucideIcon } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { SubmitResult } from '@/api/types'
import { useSession } from '@/store/session'
import { isNetworkError } from '@/store/connection'
import { toDataUrl } from '@/lib/image'
import { Button, ButtonLink, fieldClass } from '@/components/ui'
import { ErrorState } from '@/components/states'
import { StatusBadge } from '@/components/StatusBadge'
import { AREAS, routeToArea } from '@/data/areas'
import { CATEGORY_BY_ID } from '@/data/categories'
import { ALL_HAZARD_PHOTOS } from '@/data/hazardPhotos'
import { cn } from '@/lib/cn'
import { hazardLook } from '@/lib/hazardZone'
import type { ReportMapContext } from './reportContext'

const CAT_ICON: Record<string, LucideIcon> = {
  flooding: Droplet, drainage: Waves, road: TriangleAlert, tree: TreePine, streetlight: Lightbulb,
  manhole: CircleDot, burning: Flame, dumping: Trash2, grass: Sprout, poles: Zap,
}
const FEATURED = ['flooding', 'drainage', 'road']

const bar = 'absolute z-20 rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/**
 * Map-first report form. The map behind it is the form: move it until the pin sits on the hazard,
 * then pick a type, optionally add a photo and a note, and confirm.
 */
export default function ReportComposer() {
  const user = useSession((s) => s.user)!
  const nav = useNavigate()
  const categories = useQuery(() => api.listCategories())
  const { pin, setPicking, setDraft, focusOn } = useOutletContext<ReportMapContext>()
  const [categoryId, setCategoryId] = useState('')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [more, setMore] = useState(false)
  const [locMsg, setLocMsg] = useState<string | null>(null)
  const [done, setDone] = useState<SubmitResult | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // While this screen is open, the map keeps a pin at its center.
  useEffect(() => { setPicking(!done); return () => setPicking(false) }, [done, setPicking])
  // Escape leaves the form only when nothing would be lost: not while typing, and not with a note, photo or type chosen.
  const hasDraft = useRef(false)
  useEffect(() => { hasDraft.current = !!(note.trim() || photo || categoryId) }, [note, photo, categoryId])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hasDraft.current) return
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, select, [contenteditable="true"], dialog')) return
      nav('/citizen')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nav])
  useEffect(() => { if (done) titleRef.current?.focus({ preventScroll: true }) }, [done])

  const area = pin ? AREAS.find((a) => a.area_id === routeToArea(pin.lat, pin.lng)) : null
  const chosen = categories.data?.find((c) => c.category_id === categoryId)
  const ready = !!pin && !!area && !!categoryId

  // The map shows the area this hazard would cover at the pin, and the pin takes the hazard's color.
  const chosenName = chosen?.name
  useEffect(() => {
    setDraft(chosenName && categoryId ? { name: chosenName, color: hazardLook(categoryId).color } : null)
    return () => setDraft(null)
  }, [chosenName, categoryId, setDraft])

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
    } catch (e) {
      // The server's own words when it refused (and said why); otherwise the usual advice. A failed upload leaves no report behind.
      const own = e instanceof Error && e.message && !isNetworkError(e) && !/^(Failed|Load failed|TypeError)/i.test(e.message) ? e.message : ''
      setError(own ? `The report was not sent. ${own}` : 'The report was not sent. Check your connection and try again. Nothing was saved, so it is safe to try again.')
      setBusy(false)
    }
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

  const all = categories.data ?? []
  const slugOf = (id: string) => CATEGORY_BY_ID.get(id)?.slug ?? ''
  const featured = all.filter((c) => FEATURED.includes(slugOf(c.category_id)) || c.category_id === categoryId)
  const shown = more || all.length <= 4 ? all : (featured.length ? featured : all.slice(0, 3))
  const where = area ? `${area.area_name}, ${area.city_muni}` : pin ? 'Outside demo zones' : 'Finding the pin spot'

  return (
    <>
      <header className={cn(bar, 'transition-[opacity,translate] duration-300 ease-smooth starting:-translate-y-3 starting:opacity-0 left-3 top-3 flex items-center gap-4 px-4 py-2.5 md:left-4 md:top-4')}>
        <Link to="/citizen" className="flex min-h-11 items-center gap-2 text-sm font-medium hover:underline" title="Cancel (Esc)"><ArrowLeft className="size-4" aria-hidden="true" />Cancel</Link>
        <span className="h-5 w-px bg-line" aria-hidden="true" />
        <h2 ref={titleRef} className="flex items-center gap-2 text-sm font-medium"><Crosshair className="size-4" aria-hidden="true" />Drag map to position pin</h2>
      </header>

      <section aria-label="Report details" className={cn(bar, 'transition-[opacity,translate] duration-300 ease-smooth starting:translate-y-4 starting:opacity-0 bottom-3 left-3 right-3 max-h-[46dvh] overflow-y-auto p-4 md:bottom-4 md:left-1/2 md:right-auto md:w-[min(60rem,calc(100%-2rem))] md:-translate-x-1/2')}>
        <div aria-live="polite" className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={locate} disabled={locating} aria-label={`Use my location. The pin is at ${where}`}
            className={cn('inline-flex h-10 items-center gap-2 rounded-md border bg-surface px-3 text-sm font-medium hover:bg-sunken disabled:opacity-60', area ? 'border-line-strong' : 'border-signal-ink/40 text-signal-ink')}>
            {area ? <Crosshair className={cn('size-4 text-ink-2', locating && 'animate-spin')} aria-hidden="true" /> : <TriangleAlert className="size-4" aria-hidden="true" />}{where}
          </button>
          {!area && pin && <span className="text-xs text-signal-ink">Move the map so the pin is inside a dashed zone.</span>}
          {locMsg && <span role="status" className="text-xs text-ink-2">{locMsg}</span>}
        </div>

        {/* On phones the note takes its own full row under the photo and hazard types. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 md:grid-rows-[auto_1fr]">
          <div className="md:row-span-2">
            <input ref={file} type="file" accept="image/*" capture="environment" aria-label="Choose a photo" className="sr-only" tabIndex={-1} onChange={(e) => addFile(e.target.files?.[0])} />
            {photo ? (
              <div className="relative size-[5.5rem] overflow-hidden rounded-md border border-line">
                <img src={photo} alt="Attached hazard" className="size-full object-cover" />
                <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink"><X className="size-3.5" aria-hidden="true" /></button>
              </div>
            ) : (
              <>
                <button type="button" onClick={() => file.current?.click()} className="flex size-[5.5rem] flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-line-strong text-sm text-ink-2 hover:border-brand-600 hover:bg-brand-50">
                  <Camera className="size-6" strokeWidth={1.5} aria-hidden="true" />Photo
                </button>
                <button type="button" onClick={() => setPhoto(ALL_HAZARD_PHOTOS[Math.floor(Math.random() * ALL_HAZARD_PHOTOS.length)])} className="mt-1 block min-h-11 w-full text-center text-xs font-medium text-brand-700 hover:underline">Use sample</button>
              </>
            )}
          </div>

          <div className="min-w-0">
            {categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : (
              <div role="radiogroup" aria-label="Hazard type" className="flex flex-wrap gap-1.5 md:gap-2">
                {shown.map((c) => {
                  const on = categoryId === c.category_id
                  const Icon = CAT_ICON[slugOf(c.category_id)] ?? Tag
                  return (
                    <button key={c.category_id} type="button" role="radio" aria-checked={on} onClick={() => setCategoryId(c.category_id)} title={c.description ?? undefined}
                      className={cn('inline-flex h-10 items-center gap-1.5 rounded-full border px-2.5 text-sm md:gap-2 md:px-4 font-medium transition-colors', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface hover:bg-sunken')}>
                      <Icon className="size-4" style={on ? undefined : { color: hazardLook(c.category_id).color }} aria-hidden="true" />{c.name}
                    </button>
                  )
                })}
                {all.length > 4 && (
                  <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-sm md:px-4 font-medium hover:bg-sunken">
                    {more ? 'Less' : 'More'}<Plus className={cn('size-4 transition-transform', more && 'rotate-45')} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="col-span-2 min-w-0 space-y-2 md:col-span-1">
            <div className="flex items-center gap-3">
              <label htmlFor="note" className="sr-only">Quick note (optional)</label>
              <input id="note" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Add a quick note…" className={cn(fieldClass, 'h-11 min-w-0 flex-1')} />
              <Button variant="primary" disabled={!ready} loading={busy} onClick={submit} className="h-11 shrink-0 px-5">{busy ? 'Sending' : <>Report<ArrowRight className="size-4" aria-hidden="true" /></>}</Button>
            </div>
            <p className="text-xs text-ink-3">{ready ? 'Everyone can see the hazard, note and photo, but not your name.' : !categoryId ? 'Pick a hazard type to continue.' : 'Place the pin inside a zone.'}</p>
          </div>
        </div>
        {error && <div className="mt-3"><ErrorState message={error} /></div>}
      </section>
    </>
  )
}
