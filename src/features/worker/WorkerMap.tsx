import { useCallback, useMemo, useState } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { ChevronUp } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import { AwarenessMap, type LatLng } from '@/components/AwarenessMap'
import { MapRail, TopBar } from '@/components/MapChrome'
import { ErrorState, Skeleton } from '@/components/states'
import { Button } from '@/components/ui'
import { AREAS } from '@/data/areas'
import { cn } from '@/lib/cn'
import { useMinWidth } from '@/lib/useMinWidth'
import { useSession } from '@/store/session'
import { JobDetail, type Draft } from './JobDetail'
import { JobList } from './JobList'
import { metersBetween, standingOf, usePosition, useWorkerReports } from './useWorkerReports'

const EMPTY_DRAFT: Draft = { action: '', proof: [] }

/**
 * Worker home: the map of reports in and near the worker's area, with one panel over it (right side on desktop,
 * bottom sheet on phones). The panel lists jobs, and shows the selected report with its next step.
 * The selection lives in the URL (/worker/reports/:id), so the back button, notifications and history all work.
 */
export default function WorkerMap() {
  const user = useSession((s) => s.user)!
  const nav = useNavigate()
  const id = useMatch('/worker/reports/:id')?.params.id ?? null
  const wide = useMinWidth(1024)
  const here = usePosition()
  const { jobs, open, all, loaded, error, reload } = useWorkerReports(user, here)
  const linked = useQuery(async () => ({ id, report: id ? await api.getReport(id) : null }), [id])
  const [expanded, setExpanded] = useState(false) // phones: is the list pulled up?
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [center, setCenter] = useState<LatLng | null>(null)
  const [focus, setFocus] = useState<(LatLng & { key: number; zoom?: number }) | null>(null)
  const focusOn = useCallback((p: LatLng, zoom?: number) => setFocus({ ...p, key: Date.now(), zoom }), [])

  // The fetched report is the freshest; the list's copy shows at once while it loads.
  const fetched = linked.data?.id === id ? linked.data : null
  const selected = id ? fetched?.report ?? all.find((r) => r.report_id === id) ?? null : null
  const missing = !!id && !selected && !!fetched
  const onMap = useMemo(() => (selected && !all.some((r) => r.report_id === selected.report_id) ? [...all, selected] : all), [all, selected])

  const select = useCallback((r: ReportView | null) => {
    if (r) { if (r.report_id !== id) nav(`/worker/reports/${r.report_id}`, { replace: !!id }) }
    else { setExpanded(false); if (id) nav('/worker') }
  }, [id, nav])

  const home = useMemo(() => {
    const a = AREAS.find((x) => x.area_id === user.area_id)
    return a && { areaId: a.area_id, center: { lat: (a.bounds[0] + a.bounds[2]) / 2, lng: (a.bounds[1] + a.bounds[3]) / 2 } }
  }, [user.area_id])
  // Keeps the area and the selected pin in the part of the map the panel does not cover.
  const padding = useMemo(() => ({ top: 0, left: 0, right: wide ? 400 : 0, bottom: wide ? 0 : Math.round(window.innerHeight * (id ? 0.4 : 0.08)) }), [wide, id])

  const collapsed = !wide && !id && !expanded
  const summary = `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} · ${open.length} nearby`

  return (
    <div className="awareness-map absolute inset-0 overflow-hidden [--map-inset-bottom:4.5rem] lg:[--map-inset-bottom:0px] lg:[--map-inset-right:25rem]">
      <h1 className="sr-only">Jobs map</h1>
      <AwarenessMap only={onMap} home={home} padding={padding} selectedId={id} onSelect={select} onView={setCenter} focus={focus} recenterArea={user.area_id} className="absolute inset-0 rounded-none border-0" />
      <MapRail />
      <TopBar reports={all} center={center} onFocus={focusOn} onSelect={select} />

      <section aria-label="Jobs" data-collapsed={collapsed} onKeyDown={(e) => { if (e.key === 'Escape') select(null) }}
        className="job-panel absolute inset-x-0 bottom-0 z-10 flex max-h-[70%] flex-col rounded-t-2xl border-t border-line bg-surface shadow-pop lg:inset-x-auto lg:bottom-auto lg:right-4 lg:top-4 lg:max-h-[calc(100%-2rem)] lg:w-96 lg:rounded-lg lg:border">
        {id ? (
          <div key={id} className="flex min-h-0 flex-col transition-[opacity,translate] duration-200 ease-smooth starting:translate-y-2 starting:opacity-0">
            {selected ? (
              <JobDetail report={selected} standing={standingOf(selected, user)} meters={here && metersBetween(here, selected)}
                draft={drafts[id] ?? EMPTY_DRAFT} onDraft={(d) => setDrafts((prev) => ({ ...prev, [id]: d }))} onClose={() => select(null)} />
            ) : missing ? (
              <div className="p-5">
                <h2 className="text-lg">Report not found</h2>
                <p className="mt-1 text-ink-2">It may have been removed, or the link is wrong.</p>
                <Button variant="quiet" className="mt-4" onClick={() => select(null)}>Back to the map</Button>
              </div>
            ) : linked.error ? <div className="p-4"><ErrorState message={linked.error} onRetry={linked.reload} /></div>
              : <div role="status" aria-label="Loading" className="space-y-3 p-4"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-40" /></div>}
          </div>
        ) : (
          <>
            {wide
              ? <h2 className="px-4 pb-3 pt-4 text-xl">Jobs</h2>
              : (
                <button type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} aria-controls="job-list" className="flex h-[4.5rem] w-full shrink-0 items-center justify-between gap-3 px-4 text-left">
                  <span><span className="block font-display text-lg font-semibold leading-tight">Jobs</span><span className="block text-sm text-ink-2">{loaded ? summary : 'Loading'}</span></span>
                  <ChevronUp className={cn('size-5 text-ink-2 transition-transform duration-300 ease-smooth', expanded && 'rotate-180')} aria-hidden="true" />
                </button>
              )}
            <div id="job-list" inert={collapsed} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {error && !loaded ? <div className="px-4 pb-4"><ErrorState message={error} onRetry={reload} /></div>
                : !loaded ? <div role="status" aria-label="Loading" className="space-y-3 px-4 pb-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
                : <JobList jobs={jobs} open={open} here={here} hasArea={!!home} onOpen={select} />}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
