import { useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { Button, fieldClass } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/states'
import { categoryColor } from '@/data/categories'
import { cn } from '@/lib/cn'
import type { Area, HazardCategory } from '@/types'

function useAction() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function run(fn: () => Promise<unknown>): Promise<boolean> {
    setBusy(true); setErr(null)
    try { await fn(); return true } catch (e) { setErr(e instanceof Error ? e.message : 'That did not save. Try again.'); return false } finally { setBusy(false) }
  }
  return { busy, err, run, clear: () => setErr(null) }
}

function ZoneRow({ area, reports, people }: { area: Area; reports: number; people: number }) {
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(area.area_name)
  const [lgu, setLgu] = useState(area.lgu_name)
  const a = useAction()
  async function save(e: FormEvent) {
    e.preventDefault()
    if (await a.run(() => api.updateArea(area.area_id, { area_name: name, lgu_name: lgu }))) setEdit(false)
  }
  if (!edit) return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3">
      <div className="min-w-40 flex-1 basis-48"><p className="font-semibold">{area.area_name}</p><p className="text-sm text-ink-2">{area.lgu_name} · {area.city_muni}</p></div>
      <p className="tnum text-sm text-ink-2">{reports} reports · {people} people</p>
      <button onClick={() => { setName(area.area_name); setLgu(area.lgu_name); setEdit(true) }} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
        <Pencil className="size-4" aria-hidden="true" />Edit<span className="sr-only"> {area.area_name}</span>
      </button>
    </li>
  )
  return (
    <li className="px-4 py-3">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="max-sm:w-full"><label htmlFor={`z-${area.area_id}`} className="mb-1 block text-xs font-medium">Zone name</label><input autoComplete="off" id={`z-${area.area_id}`} value={name} onChange={(e) => setName(e.target.value)} required className={cn(fieldClass, 'h-10 w-full sm:w-56')} /></div>
        <div className="max-sm:w-full"><label htmlFor={`l-${area.area_id}`} className="mb-1 block text-xs font-medium">LGU</label><input autoComplete="off" id={`l-${area.area_id}`} value={lgu} onChange={(e) => setLgu(e.target.value)} required className={cn(fieldClass, 'h-10 w-full sm:w-56')} /></div>
        <Button type="submit" loading={a.busy} disabled={!name.trim() || !lgu.trim()}><Check className="size-4" aria-hidden="true" />Save</Button>
        <Button type="button" variant="ghost" onClick={() => { setEdit(false); a.clear() }}>Cancel</Button>
      </form>
      {a.err && <p role="alert" className="mt-2 text-sm text-danger">{a.err}</p>}
    </li>
  )
}

function CategoryRow({ cat, used }: { cat: HazardCategory; used: number }) {
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(cat.name)
  const [desc, setDesc] = useState(cat.description ?? '')
  const [sure, setSure] = useState(false)
  const a = useAction()
  async function save(e: FormEvent) {
    e.preventDefault()
    if (await a.run(() => api.saveCategory({ category_id: cat.category_id, name, description: desc }))) setEdit(false)
  }
  if (!edit) return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
      <span className="size-3 shrink-0 rounded-full" style={{ background: categoryColor(cat.category_id) }} aria-hidden="true" />
      <div className="min-w-0 flex-1"><p className="font-semibold">{cat.name}</p><p className="text-sm text-ink-2">{cat.description}</p></div>
      <p className="tnum text-sm text-ink-2">{used} {used === 1 ? 'report' : 'reports'}</p>
      <div className="flex items-center gap-1">
        <button onClick={() => { setName(cat.name); setDesc(cat.description ?? ''); setEdit(true) }} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"><Pencil className="size-4" aria-hidden="true" />Edit<span className="sr-only"> {cat.name}</span></button>
        {sure ? (
          <span className="flex items-center gap-1">
            <button onClick={async () => { if (!(await a.run(() => api.deleteCategory(cat.category_id)))) setSure(false) }} disabled={a.busy} className="rounded-md bg-danger px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#8f1c13]">Delete {cat.name}</button>
            <button onClick={() => setSure(false)} className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-ink-2 hover:bg-sunken">Keep</button>
          </span>
        ) : (
          <button disabled={used > 0 || a.busy} onClick={() => setSure(true)} title={used > 0 ? 'In use by reports, so it cannot be deleted' : 'Delete category'}
            className="grid size-9 pointer-coarse:size-11 place-items-center rounded-md text-ink-2 hover:bg-danger-bg hover:text-danger disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-2">
            <Trash2 className="size-4" aria-hidden="true" /><span className="sr-only">Delete {cat.name}</span>
          </button>
        )}
      </div>
      {a.err && <p role="alert" className="basis-full text-sm text-danger">{a.err}</p>}
    </li>
  )
  return (
    <li className="px-4 py-3">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="max-sm:w-full"><label htmlFor={`c-${cat.category_id}`} className="mb-1 block text-xs font-medium">Name</label><input autoComplete="off" id={`c-${cat.category_id}`} value={name} onChange={(e) => setName(e.target.value)} required className={cn(fieldClass, 'h-10 w-full sm:w-56')} /></div>
        <div className="min-w-0 flex-1 basis-60 max-sm:w-full"><label htmlFor={`d-${cat.category_id}`} className="mb-1 block text-xs font-medium">Description</label><input autoComplete="off" id={`d-${cat.category_id}`} value={desc} onChange={(e) => setDesc(e.target.value)} className={cn(fieldClass, 'h-10')} /></div>
        <Button type="submit" loading={a.busy} disabled={!name.trim()}><Check className="size-4" aria-hidden="true" />Save</Button>
        <Button type="button" variant="ghost" onClick={() => { setEdit(false); a.clear() }}><X className="size-4" aria-hidden="true" />Cancel</Button>
      </form>
      {a.err && <p role="alert" className="mt-2 text-sm text-danger">{a.err}</p>}
    </li>
  )
}

function NewCategory() {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const a = useAction()
  async function add(e: FormEvent) {
    e.preventDefault()
    if (await a.run(() => api.saveCategory({ name, description: desc }))) { setName(''); setDesc('') }
  }
  return (
    <form onSubmit={add} className="flex flex-wrap items-end gap-3 border-t border-line bg-sunken/40 px-4 py-4">
      <div className="max-sm:w-full"><label htmlFor="nc-name" className="mb-1 block text-xs font-medium">New category</label><input autoComplete="off" id="nc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Stray animals…" className={cn(fieldClass, 'h-10 w-full sm:w-56')} /></div>
      <div className="min-w-0 flex-1 basis-60 max-sm:w-full"><label htmlFor="nc-desc" className="mb-1 block text-xs font-medium">Description</label><input autoComplete="off" id="nc-desc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Loose dogs or other animals on the street…" className={cn(fieldClass, 'h-10')} /></div>
      <Button type="submit" loading={a.busy} disabled={!name.trim()}><Plus className="size-4" aria-hidden="true" />Add category</Button>
      {a.err && <p role="alert" className="basis-full text-sm text-danger">{a.err}</p>}
    </form>
  )
}

export default function AdminSettings() {
  const areas = useQuery(() => api.listAreas())
  const cats = useQuery(() => api.listCategories())
  const reports = useQuery(() => api.listReports())
  const users = useQuery(() => api.listUsers())
  const error = areas.error ?? cats.error ?? reports.error ?? users.error
  const head = <PageHeader title="Areas and categories" description="The zones reports are routed to, and the hazard types residents can pick when they report." />

  if (error) return <>{head}<ErrorState message={error} onRetry={() => { areas.reload(); cats.reload(); reports.reload(); users.reload() }} /></>
  const A = areas.data, C = cats.data, R = reports.data, U = users.data
  if (!A || !C || !R || !U) return <>{head}<Skeleton className="h-96" /></>

  return (
    <>
      {head}
      <div className="max-w-4xl space-y-10">
        <section aria-labelledby="zones">
          <h2 id="zones" className="text-lg">Zones</h2>
          <p className="mb-3 mt-0.5 text-sm text-ink-2">You can rename a zone or its LGU. Boundaries are fixed in this demo, so new zones cannot be drawn.</p>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {A.map((a) => <ZoneRow key={a.area_id} area={a} reports={R.filter((r) => r.area_id === a.area_id).length} people={U.filter((u) => u.area_id === a.area_id).length} />)}
          </ul>
        </section>
        <section aria-labelledby="cats">
          <h2 id="cats" className="text-lg">Hazard categories</h2>
          <p className="mb-3 mt-0.5 text-sm text-ink-2">A category can be deleted only while no report uses it.</p>
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <ul className="divide-y divide-line">
              {C.map((c) => <CategoryRow key={c.category_id} cat={c} used={R.filter((r) => r.category_id === c.category_id).length} />)}
            </ul>
            <NewCategory />
          </div>
        </section>
      </div>
    </>
  )
}
