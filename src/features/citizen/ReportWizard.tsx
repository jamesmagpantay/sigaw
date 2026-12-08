import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CircleCheck } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { PhotoUploader } from '@/components/PhotoUploader'
import { LocationPicker, type LatLng } from '@/components/LocationPicker'
import { Button, ButtonLink, fieldClass } from '@/components/ui'
import { ErrorState } from '@/components/states'
import { StatusBadge } from '@/components/StatusBadge'
import { AREAS, routeToArea } from '@/data/areas'
import { CATEGORIES } from '@/data/categories'
import { ALL_HAZARD_PHOTOS } from '@/data/hazardPhotos'
import { cn } from '@/lib/cn'

const STEPS = ['Photos', 'Details', 'Location'] as const

export default function ReportWizard() {
  const user = useSession((s) => s.user)!
  const categories = useQuery(() => api.listCategories())
  const [step, setStep] = useState(0)
  const [photos, setPhotos] = useState<string[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [pos, setPos] = useState<LatLng | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<ReportView | null>(null)

  const area = pos ? AREAS.find((a) => a.area_id === routeToArea(pos.lat, pos.lng)) : null
  const valid = [photos.length > 0, !!categoryId && description.trim().length >= 10, !!pos && !!area]

  async function submit() {
    if (!pos) return
    setBusy(true); setError(null)
    try {
      setDone(await api.createReport({ user_id: user.user_id, category_id: categoryId, description: description.trim(), latitude: pos.lat, longitude: pos.lng, photos }))
    } catch { setError('The report was not sent. Check your connection and try again.'); setBusy(false) }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl pt-4 text-center">
        <CircleCheck className="mx-auto size-12 text-st-resolved" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="mt-4 text-[1.75rem]">Report sent</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-2">
          It was routed to <strong className="text-ink">{done.area?.lgu_name}</strong> for <strong className="text-ink">{done.area?.area_name}</strong>. A worker will be assigned and you will be notified.
        </p>
        <div className="mt-6 rounded-lg border border-line bg-surface p-4 text-left">
          <div className="flex items-center justify-between gap-3"><p className="font-semibold">{done.category.name}</p><StatusBadge status={done.status} /></div>
          <p className="mt-1 text-ink-2">{done.description}</p>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink to={`/citizen/reports/${done.report_id}`}>Track this report</ButtonLink>
          <ButtonLink to="/citizen" variant="quiet">Back to overview</ButtonLink>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Report a hazard" description="Three quick steps. Your report goes to the LGU crew responsible for the spot you pin." />
      <ol className="mb-6 flex max-w-xl items-center gap-2" aria-label="Progress">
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

      <div className="max-w-3xl rounded-lg border border-line bg-surface p-5 md:p-6">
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
                    const meta = CATEGORIES.find((x) => x.category_id === c.category_id)!
                    const on = categoryId === c.category_id
                    return (
                      <button key={c.category_id} type="button" role="radio" aria-checked={on} onClick={() => setCategoryId(c.category_id)}
                        className={cn('flex items-start gap-3 rounded-md border p-3 text-left transition-colors hover:bg-sunken', on ? 'border-brand-600 bg-brand-50 hover:bg-brand-50' : 'border-line')}>
                        <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: meta.color }} aria-hidden="true" />
                        <span><span className="block text-sm font-semibold">{c.name}</span><span className="block text-sm text-ink-2">{c.description}</span></span>
                      </button>
                    )
                  })}
                </div>
              )}
            </fieldset>
            <div>
              <label htmlFor="desc" className="mb-1.5 block font-display text-lg font-semibold">What do you see?</label>
              <textarea id="desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={400}
                placeholder="Describe it in English or Filipino. Mention nearby landmarks if you can."
                className={cn(fieldClass, 'py-2.5')} />
              <p className="mt-1 text-sm text-ink-3"><span className="tnum">{description.trim().length}</span>/400 · at least 10 characters</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="mb-3 font-display text-lg font-semibold">Where is it?</legend>
            <LocationPicker value={pos} onChange={setPos} />
          </fieldset>
        )}

        {error && <div className="mt-4"><ErrorState message={error} /></div>}

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
          {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" aria-hidden="true" />Back</Button>
            : <Link to="/citizen" className="text-sm font-medium text-ink-2 underline-offset-2 hover:underline">Cancel</Link>}
          {step < 2
            ? <Button disabled={!valid[step]} onClick={() => setStep(step + 1)}>Continue<ArrowRight className="size-4" aria-hidden="true" /></Button>
            : <Button variant="signal" disabled={!valid[2] || !valid[0] || !valid[1]} loading={busy} onClick={submit}>{busy ? 'Sending' : 'Send report'}</Button>}
        </div>
      </div>
    </>
  )
}
