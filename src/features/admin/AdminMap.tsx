import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDistanceToNowStrict } from 'date-fns'
import { ChevronUp, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { AwarenessMap, type LatLng } from '@/components/AwarenessMap'
import { MapRail, TopBar } from '@/components/MapChrome'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { fieldClass } from '@/components/ui'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import { useMinWidth } from '@/lib/useMinWidth'
import type { ReportStatus } from '@/types'

/**
 * LGU hazard map: the same full-screen 3D map and floating chrome as the citizen's home, showing every report in the
 * LGU. One panel over it (right on desktop, bottom sheet on phones) filters by status, zone and category and lists
 * what is shown. New reports appear as citizens send them.
 */
export default function AdminMap() {
  const { data, error, reload } = useQuery(() => api.listReports())
  const areas = useQuery(() => api.listAreas())
  const cats = useQuery(() => api.listCategories())
  const wide = useMinWidth(1024)
  const [on, setOn] = useState<Set<ReportStatus>>(new Set(['pending', 'assigned', 'in_progress']))
  const [area, setArea] = useState('')
  const [cat, setCat] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false) // phones: is the panel pulled up?
  const [center, setCenter] = useState<LatLng | null>(null)
  const [focus, setFocus] = useState<(LatLng & { key: number; zoom?: number }) | null>(null)
  const focusOn = useCallback((p: LatLng, zoom?: number) => setFocus({ ...p, key: Date.now(), zoom }), [])

  const all = useMemo(() => data ?? [], [data])
  const shown = useMemo(() => all.filter((r) => on.has(r.status) && (!area || r.area_id === area) && (!cat || r.category_id === cat)), [all, on, area, cat])
  const picked = all.find((r) => r.report_id === sel) ?? null
  const select = useCallback((r: ReportView | null) => { setSel(r?.report_id ?? null); if (r && !wide) setExpanded(true) }, [wide])
  const toggle = (s: ReportStatus) => setOn((prev) => { const n = new Set(prev); if (n.has(s)) n.delete(s); else n.add(s); return n })
  const padding = useMemo(() => ({ top: 0, left: 0, right: wide ? 400 : 0, bottom: wide ? 0 : Math.round(window.innerHeight * 0.08) }), [wide])
  const collapsed = !wide && !expanded

  return (
    <div className="awareness-map absolute inset-0 overflow-hidden [--map-inset-bottom:4.5rem] lg:[--map-inset-bottom:0px] lg:[--map-inset-right:25rem]">
      <h1 className="sr-only">Hazard map</h1>
      <AwarenessMap only={shown} padding={padding} selectedId={sel} onSelect={select} onView={setCenter} focus={focus} recenterArea={null} className="absolute inset-0 rounded-none border-0" />
      <MapRail />
      <TopBar reports={all} center={center} onFocus={focusOn} onSelect={select} />

      <section aria-label="Reports on the map" data-collapsed={collapsed} onKeyDown={(e) => { if (e.key === 'Escape') setSel(null) }}
        className="job-panel absolute inset-x-0 bottom-0 z-10 flex max-h-[70%] flex-col rounded-t-2xl border-t border-line bg-surface shadow-pop lg:inset-x-auto lg:bottom-auto lg:right-4 lg:top-4 lg:max-h-[calc(100%-2rem)] lg:w-96 lg:rounded-lg lg:border">
        {wide
          ? <h2 className="px-4 pb-2 pt-4 text-xl">Hazards <span className="tnum text-base font-medium text-ink-2">{data ? shown.length : ''}</span></h2>
          : (
            <button type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} aria-controls="map-panel" className="flex h-[4.5rem] w-full shrink-0 items-center justify-between gap-3 px-4 text-left">
              <span><span className="block font-display text-lg font-semibold leading-tight">Hazards</span><span className="block text-sm text-ink-2">{data ? `${shown.length} shown` : 'Loading'}</span></span>
              <ChevronUp className={cn('size-5 text-ink-2 transition-transform duration-300 ease-smooth', expanded && 'rotate-180')} aria-hidden="true" />
            </button>
          )}

        <div id="map-panel" inert={collapsed} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap gap-1.5 px-4 pb-2">
            {STATUS_ORDER.map((s) => {
              const M = STATUS_META[s]
              const n = data?.filter((r) => r.status === s).length
              return (
                <button key={s} aria-pressed={on.has(s)} onClick={() => toggle(s)}
                  className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors', on.has(s) ? 'border-ink bg-surface text-ink' : 'border-line bg-transparent text-ink-3 hover:bg-sunken')}>
                  <span className="size-2.5 rounded-full" style={{ background: M.pin, opacity: on.has(s) ? 1 : 0.35 }} aria-hidden="true" />
                  {M.label}<span className="tnum opacity-70">{n ?? ''}</span>
                </button>
              )
            })}
          </div>
          <div className="flex gap-2 px-4 pb-3">
            <select aria-label="Zone" value={area} onChange={(e) => setArea(e.target.value)} className={cn(fieldClass, 'h-9 min-w-0 flex-1 text-sm')}>
              <option value="">All zones</option>{areas.data?.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
            </select>
            <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className={cn(fieldClass, 'h-9 min-w-0 flex-1 text-sm')}>
              <option value="">All categories</option>{cats.data?.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
            </select>
          </div>

          {picked && (
            <div className="border-y border-line p-4">
              <div className="flex gap-3">
                <img src={picked.photos[0]?.image_url} alt="" width={64} height={64} decoding="async" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{picked.category.name}</p>
                    <button onClick={() => setSel(null)} aria-label="Close report card" className="-m-1 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button>
                  </div>
                  <div className="mt-1"><StatusBadge status={picked.status} /></div>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-ink-2">{picked.description}</p>
              <p className="mt-1 text-xs text-ink-3">Tier {picked.severity_tier} of 3 · {picked.report_count} {picked.report_count === 1 ? 'report' : 'reports'}</p>
              <Link to={`/admin/reports?report=${picked.report_id}`} className="mt-2 inline-block text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
                {picked.status === 'pending' ? 'Assign a worker' : 'Open report'}
              </Link>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {error ? <div className="p-4"><ErrorState message={error} onRetry={reload} /></div>
              : !data ? <div role="status" aria-label="Loading" className="space-y-3 px-4 pb-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
              : shown.length === 0 ? <div className="p-4"><EmptyState title="Nothing to show" body="Turn a status back on or clear a filter." /></div>
              : (
                <ul className="divide-y divide-line">
                  {shown.map((r) => (
                    <li key={r.report_id}>
                      <button onClick={() => { setSel(r.report_id); focusOn({ lat: r.latitude, lng: r.longitude }) }} aria-pressed={r.report_id === sel}
                        className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-sunken', r.report_id === sel && 'bg-brand-50 hover:bg-brand-50')}>
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_META[r.status].pin }} aria-hidden="true" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{r.category.name}</span>
                          <span className="block truncate text-xs text-ink-2">{r.area?.area_name} · {formatDistanceToNowStrict(new Date(r.created_at))}</span></span>
                        <span className="sr-only">{STATUS_META[r.status].label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </div>
      </section>
    </div>
  )
}
