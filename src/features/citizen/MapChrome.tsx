import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowUpRight, LogOut, MapPin, Plus, Repeat, Search, UserRound } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import type { Alert } from '@/types'
import { Logo } from '@/components/Logo'
import { AREAS } from '@/data/areas'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { ALERT_STYLE } from '@/lib/alerts'
import { cn } from '@/lib/cn'
import { isLiveBackend } from '@/lib/supabase'
import { NAV } from '@/lib/nav'
import { STATUS_META } from '@/lib/status'
import { useConnection } from '@/store/connection'
import { useSession } from '@/store/session'
import type { LatLng } from './reportContext'

const card = 'rounded-lg border border-line bg-surface/95 shadow-pop backdrop-blur-sm'

/** Account popover: who is signed in, demo account switch, sign out. Opens from the rail or, on phones, the top bar. */
function AccountMenu({ className, side }: { className?: string; side: 'right' | 'below' }) {
  const { user, signIn, signOut } = useSession()
  const offline = useConnection((c) => c.mode === 'offline')
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', off); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', key) }
  }, [open])
  if (!user) return null
  return (
    <div ref={box} className={cn('relative', className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label="Account" title="Account"
        className={cn('grid size-11 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-sunken', open && 'bg-sunken text-ink')}>
        <UserRound className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className={cn(card, 'absolute z-30 w-64 p-2', side === 'right' ? 'bottom-0 left-[calc(100%+0.75rem)]' : 'right-0 top-[calc(100%+0.5rem)]')}>
          <div className="px-3 pb-2 pt-1">
            <p className="truncate text-sm font-semibold">{user.full_name}</p>
            <p className="text-xs text-ink-3">{ROLE_LABEL[user.role]} · {!isLiveBackend ? 'Offline demo data' : offline ? 'Offline: demo data on this device' : 'Connected to Supabase'}</p>
          </div>
          <p className="border-t border-line px-3 pb-1 pt-2 text-xs font-medium text-ink-3"><Repeat className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />Switch demo account</p>
          {DEMO_ACCOUNTS.filter((a) => a.role !== user.role).map((a) => (
            <button key={a.role} role="menuitem" onClick={async () => { await signIn(a.email, a.password); nav(ROLE_HOME[a.role]) }}
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink-2 hover:bg-sunken">{ROLE_LABEL[a.role]}</button>
          ))}
          <button role="menuitem" onClick={async () => { await signOut(); nav('/login') }}
            className="mt-1 flex w-full items-center gap-2 border-t border-line px-3 py-2 pt-2.5 text-left text-sm font-medium text-ink-2 hover:bg-sunken">
            <LogOut className="size-4" aria-hidden="true" />Sign out
          </button>
        </div>
      )}
    </div>
  )
}

/** The slim floating icon rail on the left of the map (desktop). */
export function MapRail({ openCount }: { openCount: number }) {
  const user = useSession((s) => s.user)!
  const notes = useQuery(() => api.listNotifications(user.user_id), [user.user_id])
  const unread = notes.data?.some((n) => !n.is_read) ?? false
  const badge: Record<string, number | boolean> = { '/citizen/reports': openCount, '/citizen/notifications': unread }
  return (
    <nav aria-label="Main" className={cn(card, 'absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1 p-1.5 md:flex')}>
      {NAV.citizen.map(({ to, label, icon: Icon, end }) => {
        const b = badge[to]
        return (
          <NavLink key={to} to={to} end={end} aria-label={label} title={label}
            className={({ isActive }) => cn('relative grid size-11 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-sunken', isActive && 'bg-brand-100 text-brand-800 hover:bg-brand-100')}>
            <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
            {typeof b === 'number' && b > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold leading-5 text-white"><span className="sr-only">{b} open</span><span aria-hidden="true">{b}</span></span>}
            {b === true && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-brand-600 ring-2 ring-surface"><span className="sr-only">Unread</span></span>}
          </NavLink>
        )
      })}
      <AccountMenu side="right" />
    </nav>
  )
}

type Hit = { kind: 'area'; id: string; label: string; sub: string; at: LatLng } | { kind: 'report'; id: string; label: string; sub: string; report: ReportView }

const CHIP_BG: Record<ReportView['status'], string> = {
  pending: 'linear-gradient(135deg,#f59a23,#e8641c)',
  assigned: 'linear-gradient(135deg,#2f8fe8,#4f6bed)',
  in_progress: 'linear-gradient(135deg,#6c5ce7,#4f6bed)',
  resolved: 'linear-gradient(135deg,#2fa866,#1b8a73)',
}
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Your latest report, inside the right side of the top bar. It slides in when the page opens, stays a few seconds
 * (hover or focus keeps it), then slides left and fades out while the bar closes up behind it.
 */
function RecentChip({ report }: { report: ReportView | undefined }) {
  const [phase, setPhase] = useState<'wait' | 'in' | 'out'>('wait')
  const [paused, setPaused] = useState(false)
  const shown = useRef(false)
  useEffect(() => {
    if (!report || shown.current) return
    shown.current = true
    const t = window.setTimeout(() => setPhase('in'), 150)
    return () => window.clearTimeout(t)
  }, [report])
  useEffect(() => {
    if (phase !== 'in' || paused) return
    const t = window.setTimeout(() => setPhase('out'), 8000)
    return () => window.clearTimeout(t)
  }, [phase, paused])
  if (!report) return null
  const visible = phase === 'in'
  const slide = !reduceMotion()
  return (
    <div className={cn('hidden shrink-0 overflow-hidden transition-[max-width,opacity,transform,margin] duration-700 ease-out motion-reduce:duration-300', visible ? 'md:block ml-1 max-w-[22rem] translate-x-0 opacity-100' : cn('md:block ml-0 max-w-0 opacity-0', slide && '-translate-x-6'))}
      inert={!visible} aria-hidden={!visible}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <Link to={`/citizen/reports/${report.report_id}`} style={{ background: CHIP_BG[report.status] }}
        className="flex w-[21rem] items-center gap-2.5 rounded-lg p-1.5 pr-3 text-white shadow-sm">
        <img src={report.photos[0]?.image_url} alt="" width={36} height={36} decoding="async" className="size-9 shrink-0 rounded-md bg-white/20 object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-medium uppercase leading-3 tracking-wide text-white/80">{report.status === 'resolved' ? 'Latest report' : 'Active report'}</span>
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold leading-5">{report.category.name}</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-1.5 text-[11px] font-semibold leading-5">
              <span className="size-1.5 rounded-full bg-white" aria-hidden="true" />{STATUS_META[report.status].label}
            </span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium">View<ArrowUpRight className="size-4" aria-hidden="true" /></span>
      </Link>
    </div>
  )
}

/** Top bar of the map home: logo, search, where the map is looking, and system status. */
export function TopBar({ reports, latest, alert, center, onFocus, onSelect }: {
  reports: ReportView[]
  latest: ReportView | undefined
  alert: Alert | undefined
  center: LatLng | null
  onFocus: (p: LatLng, zoom?: number) => void
  onSelect: (r: ReportView) => void
}) {
  const offline = useConnection((c) => c.mode === 'offline') || !isLiveBackend
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const here = center ? AREAS.find((a) => center.lat >= a.bounds[0] && center.lat <= a.bounds[2] && center.lng >= a.bounds[1] && center.lng <= a.bounds[3]) : null

  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase()
    if (t.length < 2) return []
    const areas: Hit[] = AREAS.filter((a) => `${a.area_name} ${a.city_muni} ${a.lgu_name}`.toLowerCase().includes(t)).slice(0, 4).map((a) => ({
      kind: 'area', id: a.area_id, label: a.area_name, sub: a.city_muni, at: { lat: (a.bounds[0] + a.bounds[2]) / 2, lng: (a.bounds[1] + a.bounds[3]) / 2 },
    }))
    const rs: Hit[] = reports.filter((r) => `${r.category.name} ${r.description}`.toLowerCase().includes(t)).slice(0, 4).map((r) => ({
      kind: 'report', id: r.report_id, label: r.category.name, sub: `${STATUS_META[r.status].label} · ${r.description.slice(0, 40)}`, report: r,
    }))
    return [...areas, ...rs]
  }, [q, reports])

  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])

  function pick(h: Hit | undefined) {
    if (!h) return
    if (h.kind === 'area') onFocus(h.at, 15.5); else onSelect(h.report)
    setOpen(false); setQ('')
  }

  const AlertIcon = alert ? ALERT_STYLE[alert.alert_type].icon : null
  const status = offline ? { text: 'Demo mode', cls: 'bg-signal-50 text-signal-ink border-signal/40' }
    : alert && Date.now() - new Date(alert.created_at).getTime() < 24 * 3_600_000 ? { text: `${ALERT_STYLE[alert.alert_type].label} active`, cls: 'bg-danger-bg text-danger border-danger/30' }
    : { text: 'System Active • Normal', cls: 'bg-brand-50 text-brand-700 border-brand-600/25' }

  return (
    <header className={cn(card, 'absolute left-3 right-3 top-3 z-20 flex items-center gap-3 px-3 py-2.5 md:left-4 md:right-4 md:px-4 md:py-3 lg:right-auto lg:w-fit lg:max-w-[calc(100%-2rem)]')}>
      <Link to="/citizen" aria-label="SIGAW home" className="shrink-0"><Logo className="h-8" /></Link>
      <span className="hidden h-8 w-px bg-line md:block" aria-hidden="true" />
      <div ref={box} className="relative min-w-0 flex-1 md:w-72 md:flex-none xl:w-96">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input type="search" role="combobox" aria-expanded={open && hits.length > 0} aria-controls="map-search-list" aria-autocomplete="list" autoComplete="off"
          aria-label="Search areas and hazards" placeholder="Search areas or hazards…" value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0) }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            else if (e.key === 'Enter') { e.preventDefault(); pick(hits[active]) }
            else if (e.key === 'Escape') setOpen(false)
          }}
          className="h-10 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-sm placeholder:text-ink-3" />
        {open && q.trim().length >= 2 && (
          <ul id="map-search-list" role="listbox" className={cn(card, 'absolute left-0 right-0 top-[calc(100%+0.5rem)] max-h-72 overflow-y-auto p-1.5')}>
            {hits.length === 0 ? <li className="px-3 py-2 text-sm text-ink-3" role="presentation">No areas or hazards match “{q.trim()}”.</li> : hits.map((h, i) => (
              <li key={`${h.kind}-${h.id}`} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(h)}
                  className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm', i === active && 'bg-sunken')}>
                  <MapPin className={cn('size-4 shrink-0', h.kind === 'area' ? 'text-brand-600' : 'text-ink-3')} aria-hidden="true" />
                  <span className="min-w-0"><span className="block truncate font-medium">{h.label}</span><span className="block truncate text-xs text-ink-3">{h.sub}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="hidden shrink-0 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm md:flex" aria-live="polite">
        <MapPin className="size-3.5 text-brand-600" aria-hidden="true" />
        <span className="max-w-[16rem] truncate">{here ? `${here.area_name}, ${here.city_muni}` : 'Metro Manila'}</span>
      </p>
      <p className={cn('hidden shrink-0 items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium lg:flex', status.cls)}>
        {AlertIcon && !offline && <AlertIcon className="size-3.5" aria-hidden="true" />}{status.text}
      </p>
      <RecentChip report={latest} />
      <AccountMenu side="below" className="md:hidden" />
    </header>
  )
}

/** Bottom-right: the main action. */
export function ReportButton() {
  return (
    <Link to="/citizen/report/new" className="absolute bottom-3 right-3 z-10 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-pop hover:bg-brand-700 md:bottom-4 md:right-4">
      <Plus className="size-[18px]" aria-hidden="true" />Report a hazard
    </Link>
  )
}
