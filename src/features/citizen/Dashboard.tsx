import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { ChevronUp, FilePlus2, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { AwarenessMap, type LatLng } from '@/components/AwarenessMap'
import { ReportRow } from '@/components/ReportRow'
import { StatusBadge } from '@/components/StatusBadge'
import { ButtonLink } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import { ALERT_STYLE } from '@/lib/alerts'
import type { ReportMapContext } from './reportContext'

const card = 'rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/** A notification card that fades out on its own. Pauses while hovered or focused, and can be dismissed. */
function Toast({ duration, ready = true, children }: { duration: number; ready?: boolean; children: ReactNode }) {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show')
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!ready || paused || phase !== 'show') return
    const t = setTimeout(() => setPhase('fade'), duration)
    return () => clearTimeout(t)
  }, [ready, paused, phase, duration])
  useEffect(() => {
    if (phase !== 'fade') return
    const t = setTimeout(() => setPhase('gone'), 600)
    return () => clearTimeout(t)
  }, [phase])
  if (phase === 'gone') return null
  return (
    <div role="status" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      className={cn(card, 'relative p-4 pr-11 transition-opacity duration-500 motion-reduce:transition-none', phase === 'fade' && 'pointer-events-none opacity-0')}>
      {children}
      <button onClick={() => setPhase('gone')} aria-label="Dismiss" className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-ink-3 hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button>
    </div>
  )
}

/**
 * Citizen home: the 3D awareness map fills the page (AppShell gives this route a full-bleed main).
 * Everything else floats over it: fading notifications (top-left), selected pin card, the reports
 * panel (right on desktop, bottom sheet on mobile), and the report form, which the router renders
 * through <Outlet /> as a top-center popup on /citizen/report/new.
 */
export default function CitizenDashboard() {
  const user = useSession((s) => s.user)!
  const mine = useQuery(() => api.listReports({ user_id: user.user_id }), [user.user_id])
  const nearby = useQuery(() => api.listReports({ area_id: user.area_id ?? undefined }), [user.area_id])
  const alerts = useQuery(() => api.listAlerts(user.area_id), [user.area_id])
  const areas = useQuery(() => api.listAreas())
  const area = areas.data?.find((a) => a.area_id === user.area_id)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false) // mobile bottom sheet
  const [pin, setPin] = useState<LatLng | null>(null) // draft pin for the report popup
  const [picking, setPicking] = useState(false)
  const [focus, setFocus] = useState<(LatLng & { key: number }) | null>(null)
  const focusOn = useCallback((p: LatLng) => setFocus({ ...p, key: Date.now() }), [])
  const reporting = useLocation().pathname.replace(/\/$/, '') === '/citizen/report/new'

  const open = mine.data?.filter((r) => r.status !== 'resolved').length ?? 0
  const done = mine.data?.filter((r) => r.status === 'resolved').length ?? 0
  const alert = alerts.data?.[0]
  const AlertIcon = alert ? ALERT_STYLE[alert.alert_type].icon : null

  // Neighbors' reports in the citizen's area plus their own.
  const mapReports = useMemo(() => {
    const byId = new Map<string, NonNullable<typeof nearby.data>[number]>()
    for (const r of [...(nearby.data ?? []), ...(mine.data ?? [])]) byId.set(r.report_id, r)
    return [...byId.values()]
  }, [nearby.data, mine.data])
  const selected = mapReports.find((r) => r.report_id === selectedId)

  function select(id: string | null) {
    setSelectedId(id)
    if (id) setSheetOpen(false) // keep the pin card clear of the sheet on mobile
  }

  return (
    <div className="awareness-map absolute inset-0 [--map-inset-bottom:9rem] lg:[--map-inset-bottom:0px] lg:[--map-inset-right:25rem]">
      {nearby.error ? (
        <div className="absolute inset-0 grid place-items-center bg-sunken p-6"><ErrorState message={nearby.error} onRetry={nearby.reload} /></div>
      ) : !nearby.data ? (
        <Skeleton className="absolute inset-0 rounded-none" />
      ) : (
        <AwarenessMap reports={mapReports} selectedId={selectedId} highlightId={hoverId} onSelect={select} picking={picking} pin={pin} onPin={setPin} focus={focus} className="absolute inset-0 rounded-none border-0" />
      )}

      {/* Top-left notifications: they fade away on their own (hover to pause, X to dismiss) */}
      <div className={cn('absolute left-3 top-3 z-10 flex w-[calc(100%-8.5rem)] max-w-xs flex-col gap-3 lg:left-4 lg:top-4 lg:w-80', reporting && 'hidden')}>
        <Toast duration={7000} ready={!!mine.data}>
          <h1 className="text-xl">Hello, {user.full_name.split(' ')[0]}</h1>
          <p className="mt-0.5 text-sm text-ink-2">
            {mine.data
              ? <>You have <strong className="tnum text-ink">{open}</strong> open and <strong className="tnum text-ink">{done}</strong> resolved reports{area && <> in {area.area_name}</>}.</>
              : 'Loading your reports'}
          </p>
        </Toast>
        {alert && AlertIcon && (
          <Toast duration={15000}>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold', ALERT_STYLE[alert.alert_type].cls)}>
              <AlertIcon className="size-3.5" aria-hidden="true" />{ALERT_STYLE[alert.alert_type].label}
            </span>
            <p className="mt-1.5 line-clamp-2 text-sm">{alert.message}</p>
            <p className="mt-1 text-xs text-ink-3">{formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}</p>
          </Toast>
        )}
      </div>

      {/* Selected pin */}
      {selected && (
        <div className={cn(card, 'absolute inset-x-3 bottom-[9.5rem] z-10 flex gap-3 p-3 sm:right-auto sm:w-80 lg:bottom-4 lg:left-[12rem]')}>
          <img src={selected.photos[0]?.image_url} alt="" width={64} height={64} decoding="async" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{selected.category.name}</p>
              <button onClick={() => setSelectedId(null)} aria-label="Close report card" className="-m-1 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button>
            </div>
            <StatusBadge status={selected.status} className="mt-1" />
            <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{selected.description}</p>
            {selected.user_id === user.user_id && <Link to={`/citizen/reports/${selected.report_id}`} className="mt-1.5 inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline">Open your report</Link>}
          </div>
        </div>
      )}

      {/* Reports panel: right column on desktop, bottom sheet on mobile */}
      <aside aria-labelledby="mine" className={cn(card, 'absolute inset-x-3 bottom-3 z-10 flex flex-col overflow-hidden lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-4 lg:w-96', reporting && 'max-lg:hidden')}>
        <div className="flex items-center justify-between gap-2 px-4 py-3.5">
          <h2 id="mine" className="text-base">Your recent reports</h2>
          <div className="flex items-center gap-1">
            <Link to="/citizen/reports" className="touch-link text-sm font-medium text-brand-700 underline-offset-2 hover:underline">View all</Link>
            <button onClick={() => setSheetOpen((o) => !o)} aria-expanded={sheetOpen} aria-controls="mine-list" aria-label={sheetOpen ? 'Hide reports' : 'Show reports'}
              className="grid size-9 place-items-center rounded-md text-ink-2 hover:bg-sunken lg:hidden">
              <ChevronUp className={cn('size-5 transition-transform', sheetOpen && 'rotate-180')} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div id="mine-list" className={cn('min-h-0 flex-1 overflow-y-auto border-t border-line', sheetOpen ? 'max-h-[45dvh]' : 'hidden', 'lg:block lg:max-h-none')}>
          {mine.error ? <div className="p-4"><ErrorState message={mine.error} onRetry={mine.reload} /></div>
            : !mine.data ? <div className="p-4"><ListSkeleton /></div>
            : mine.data.length === 0 ? <div className="p-4"><EmptyState title="No reports yet" body="See a clogged drain or an overgrown lot? A photo and a pin is all it takes." /></div>
            : <div className="divide-y divide-line">
                {mine.data.slice(0, 5).map((r) => (
                  <div key={r.report_id} onMouseEnter={() => setHoverId(r.report_id)} onMouseLeave={() => setHoverId(null)} onFocus={() => setHoverId(r.report_id)} onBlur={() => setHoverId(null)}>
                    <ReportRow report={r} to={`/citizen/reports/${r.report_id}`} />
                  </div>
                ))}
              </div>}
        </div>
        <div className="border-t border-line p-4">
          <ButtonLink to="/citizen/report/new" variant="signal" className="h-11 w-full"><FilePlus2 className="size-4" aria-hidden="true" />Report a hazard</ButtonLink>
        </div>
      </aside>

      {/* Report form popup (child route) */}
      {reporting && <Outlet context={{ pin, setPin, setPicking, focusOn } satisfies ReportMapContext} />}
    </div>
  )
}
