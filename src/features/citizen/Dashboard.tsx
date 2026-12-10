import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { AwarenessMap, type LatLng } from '@/components/AwarenessMap'
import type { ReportView } from '@/api'
import { StatusBadge } from '@/components/StatusBadge'
import { cn } from '@/lib/cn'
import { ALERT_STYLE } from '@/lib/alerts'
import { MapRail, ReportButton, TopBar } from './MapChrome'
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
  const alerts = useQuery(() => api.listAlerts(user.area_id), [user.area_id])
  const [selected, setSelected] = useState<ReportView | null>(null)
  const [pin, setPin] = useState<LatLng | null>(null) // the map center while the report form is open
  const [picking, setPicking] = useState(false)
  const [center, setCenter] = useState<LatLng | null>(null)
  const [focus, setFocus] = useState<(LatLng & { key: number; zoom?: number }) | null>(null)
  const focusOn = useCallback((p: LatLng, zoom?: number) => setFocus({ ...p, key: Date.now(), zoom }), [])
  const reporting = useLocation().pathname.replace(/\/$/, '') === '/citizen/report/new'

  const open = mine.data?.filter((r) => r.status !== 'resolved').length ?? 0
  const alert = alerts.data?.[0]
  const AlertIcon = alert ? ALERT_STYLE[alert.alert_type].icon : null

  return (
    <div className={cn('awareness-map absolute inset-0 [--map-inset-bottom:4.5rem] md:[--map-inset-bottom:4.5rem]', reporting && '[--map-inset-bottom:17rem] md:[--map-inset-bottom:16rem]')}>
      <AwarenessMap pinned={mine.data} selectedId={selected?.report_id} onSelect={setSelected} picking={picking} onPin={setPin} onView={setCenter} focus={focus} className="absolute inset-0 rounded-none border-0" />

      <MapRail openCount={open} />
      {!reporting && (
        <>
          <TopBar reports={mine.data ?? []} latest={mine.data?.[0]} alert={alert} center={center} onFocus={focusOn} onSelect={setSelected} />
          {alert && AlertIcon && (
            <div className="absolute left-3 top-[4.75rem] z-10 w-[calc(100%-6.5rem)] max-w-xs md:left-[5.5rem] md:top-[6.25rem]">
              <Toast duration={15000}>
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold', ALERT_STYLE[alert.alert_type].cls)}>
                  <AlertIcon className="size-3.5" aria-hidden="true" />{ALERT_STYLE[alert.alert_type].label}
                </span>
                <p className="mt-1.5 line-clamp-2 text-sm">{alert.message}</p>
              </Toast>
            </div>
          )}
          <ReportButton />
        </>
      )}

      {/* Selected pin */}
      {selected && !reporting && (
        <div className={cn(card, 'absolute inset-x-3 bottom-[4.75rem] z-10 flex gap-3 p-3 md:inset-x-auto md:bottom-20 md:right-4 md:w-80')}>
          <img src={selected.photos[0]?.image_url} alt="" width={64} height={64} decoding="async" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{selected.category.name}</p>
              <button onClick={() => setSelected(null)} aria-label="Close report card" className="-m-1 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button>
            </div>
            <StatusBadge status={selected.status} className="mt-1" />
            <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{selected.description}</p>
            {selected.user_id === user.user_id && <Link to={`/citizen/reports/${selected.report_id}`} className="mt-1.5 inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline">Open your report</Link>}
          </div>
        </div>
      )}

      {/* Report form (child route): top bar and bottom bar floating over the map */}
      {reporting && <Outlet context={{ pin, setPicking, focusOn } satisfies ReportMapContext} />}
    </div>
  )
}
