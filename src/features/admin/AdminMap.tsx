import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDistanceToNowStrict } from 'date-fns'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { HazardMap } from '@/components/HazardMap'
import { haversineMeters } from '@/lib/cluster'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { fieldClass } from '@/components/ui'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import type { ReportView } from '@/api'
import type { ReportStatus } from '@/types'

/** Farthest distance, in meters, that a neighbor's report is from the hazard (the impact stretches that far). */
const reachM = (r: ReportView) => Math.max(0, ...r.entries.filter((e) => e.reach_lat !== null && e.reach_lng !== null).map((e) => Math.round(haversineMeters(r.latitude, r.longitude, e.reach_lat as number, e.reach_lng as number))))

export default function AdminMap() {
  const { data, error, reload } = useQuery(() => api.listReports())
  const areas = useQuery(() => api.listAreas())
  const cats = useQuery(() => api.listCategories())
  const [on, setOn] = useState<Set<ReportStatus>>(new Set(['pending', 'assigned', 'in_progress']))
  const [area, setArea] = useState('')
  const [cat, setCat] = useState('')
  const [sel, setSel] = useState<string | null>(null)

  // The map loads only what is in view; the side list shows exactly those reports.
  const [shown, setShown] = useState<ReportView[]>([])
  const lazy = useMemo(() => ({ status: [...on], areaId: area || undefined }), [on, area])
  const filter = useCallback((r: ReportView) => !cat || r.category_id === cat, [cat])
  const picked = shown.find((r) => r.report_id === sel)
  const toggle = (s: ReportStatus) => setOn((prev) => { const n = new Set(prev); if (n.has(s)) n.delete(s); else n.add(s); return n })

  return (
    <>
      <PageHeader title="Hazard map" description="Every report in the LGU. New reports appear here as citizens send them." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUS_ORDER.map((s) => {
          const M = STATUS_META[s]
          const n = data?.filter((r) => r.status === s).length
          return (
            <button key={s} aria-pressed={on.has(s)} onClick={() => toggle(s)}
              className={cn('inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', on.has(s) ? 'border-ink bg-surface text-ink' : 'border-line bg-transparent text-ink-3 hover:bg-sunken')}>
              <span className="size-2.5 rounded-full" style={{ background: M.pin, opacity: on.has(s) ? 1 : 0.35 }} aria-hidden="true" />
              {M.label}<span className="tnum opacity-70">{n ?? ''}</span>
            </button>
          )
        })}
        <select aria-label="Zone" value={area} onChange={(e) => setArea(e.target.value)} className={cn(fieldClass, 'h-10 w-auto pr-8')}>
          <option value="">All zones</option>{areas.data?.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
        </select>
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className={cn(fieldClass, 'h-10 w-auto pr-8')}>
          <option value="">All categories</option>{cats.data?.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
        </select>
      </div>

      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? <Skeleton className="h-[34rem]" /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <HazardMap lazy={lazy} filter={filter} onViewport={setShown} locateUser selectedId={sel} onSelect={setSel} className="h-[34rem]" />
          <div className="flex h-[34rem] flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {picked && (
              <div className="border-b border-line p-4">
                <img src={picked.photos[0]?.image_url} alt="" width={480} height={270} decoding="async" className="mb-3 aspect-[16/9] w-full rounded-md object-cover" />
                <div className="flex items-center justify-between gap-2"><p className="font-semibold">{picked.category.name}</p><StatusBadge status={picked.status} /></div>
                <p className="mt-1 line-clamp-2 text-sm text-ink-2">{picked.description}</p>
                <p className="mt-1 text-xs text-ink-3">Tier {picked.severity_tier} of 3 · {picked.report_count} {picked.report_count === 1 ? 'report' : 'reports'}{reachM(picked) > 0 && <> · reaches {reachM(picked)} m</>}</p>
                <Link to={`/admin/reports?report=${picked.report_id}`} className="mt-2 inline-block text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
                  {picked.status === 'pending' ? 'Assign a worker' : 'Open report'}
                </Link>
              </div>
            )}
            <p className="border-b border-line px-4 py-2.5 text-sm font-semibold">{shown.length} in view</p>
            <ul className="flex-1 divide-y divide-line overflow-y-auto">
              {shown.length === 0 ? <li className="p-4"><EmptyState title="Nothing in view" body="Pan or zoom the map, turn a status back on, or clear a filter." /></li>
                : shown.map((r) => (
                  <li key={r.report_id}>
                    <button onClick={() => setSel(r.report_id)} aria-pressed={r.report_id === sel}
                      className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-sunken', r.report_id === sel && 'bg-brand-50 hover:bg-brand-50')}>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_META[r.status].pin }} aria-hidden="true" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{r.category.name}</span>
                        <span className="block truncate text-xs text-ink-2">{r.area?.area_name} · {formatDistanceToNowStrict(new Date(r.created_at))}</span></span>
                      <span className="sr-only">{STATUS_META[r.status].label}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
