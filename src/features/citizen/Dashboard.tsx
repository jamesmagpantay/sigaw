import { useCallback, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { AwarenessMap, type LatLng } from '@/components/AwarenessMap'
import type { ReportView } from '@/api'
import { StatusBadge } from '@/components/StatusBadge'
import { isReporter } from '@/lib/cluster'
import { cn } from '@/lib/cn'
import { MapRail, ReportButton, TopBar } from '@/components/MapChrome'
import type { ReportMapContext } from './reportContext'

const card = 'rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/**
 * Citizen home: the 3D awareness map fills the page (AppShell gives this route a full-bleed main).
 * Everything else floats over it: fading notifications (top-left), selected pin card, the reports
 * panel (right on desktop, bottom sheet on mobile), and the report form, which the router renders
 * through <Outlet /> as a top-center popup on /citizen/report/new.
 */
export default function CitizenDashboard() {
  const user = useSession((s) => s.user)!
  const mine = useQuery(() => api.listReports({ user_id: user.user_id }), [user.user_id])
  const [selected, setSelected] = useState<ReportView | null>(null)
  const [pin, setPin] = useState<LatLng | null>(null) // the map center while the report form is open
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState<{ name: string; color: string } | null>(null)
  const [center, setCenter] = useState<LatLng | null>(null)
  const [focus, setFocus] = useState<(LatLng & { key: number; zoom?: number }) | null>(null)
  const focusOn = useCallback((p: LatLng, zoom?: number) => setFocus({ ...p, key: Date.now(), zoom }), [])
  const reporting = useLocation().pathname.replace(/\/$/, '') === '/citizen/report/new'

  const open = mine.data?.filter((r) => r.status !== 'resolved').length ?? 0

  return (
    <div className={cn('awareness-map absolute inset-0 [--map-inset-bottom:4.5rem] md:[--map-inset-bottom:4.5rem]', reporting && '[--map-inset-bottom:17rem] md:[--map-inset-bottom:16rem]')}>
      <AwarenessMap pinned={mine.data} selectedId={selected?.report_id} onSelect={setSelected} picking={picking} draft={draft} onPin={setPin} onView={setCenter} focus={focus} recenterArea={user.area_id} viewerId={user.user_id} className="absolute inset-0 rounded-none border-0" />

      {!reporting && (
        <>
          <MapRail openCount={open} />
          <TopBar reports={mine.data ?? []} latest={mine.data?.[0]} center={center} onFocus={focusOn} onSelect={setSelected} />
          <ReportButton />
        </>
      )}

      {/* Selected pin */}
      {selected && !reporting && (
        <div className={cn(card, 'transition-[opacity,translate] duration-250 ease-smooth starting:translate-y-3 starting:opacity-0 absolute inset-x-3 bottom-[4.75rem] z-10 flex gap-3 p-3 md:inset-x-auto md:bottom-20 md:right-4 md:w-80')}>
          <img src={selected.photos[0]?.image_url} alt="" width={64} height={64} decoding="async" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{selected.category.name}</p>
              <button onClick={() => setSelected(null)} aria-label="Close report card" className="-m-1 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1"><StatusBadge status={selected.status} /><span className="text-sm text-ink-2">{isReporter(selected, user.user_id) ? 'Your report' : 'Reported by someone else'}</span></div>
            <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{selected.description}</p>
            {isReporter(selected, user.user_id) && <Link to={`/citizen/reports/${selected.report_id}`} className="mt-1.5 inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline">Open your report</Link>}
          </div>
        </div>
      )}

      {/* Report form (child route): top bar and bottom bar floating over the map */}
      {reporting && <Outlet context={{ pin, setPicking, setDraft, focusOn } satisfies ReportMapContext} />}
    </div>
  )
}
