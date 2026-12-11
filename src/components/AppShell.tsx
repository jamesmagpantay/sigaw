import { NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useLayoutEffect, useState } from 'react'
import { Ellipsis, LogOut, Repeat, WifiOff } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ReloadButton } from '@/components/ReloadButton'
import { NAV } from '@/lib/nav'
import { cn } from '@/lib/cn'
import { useSession } from '@/store/session'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { isLiveBackend } from '@/lib/supabase'
import { useConnection } from '@/store/connection'
import { api } from '@/api'

function OfflineBanner({ admin, lost }: { admin: boolean; lost: boolean }) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <div role="status" className="border-b border-signal/30 bg-signal-50 px-4 py-1.5 text-sm text-signal-ink md:px-8 md:py-2.5">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-0.5">
        <p className="flex min-w-0 flex-1 items-center gap-2 font-medium">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          {lost
            ? <><span className="md:hidden">Connection lost. Using demo data on this device.</span><span className="hidden md:inline">Connection lost. You are using demo data stored on this device; changes will not reach other people.</span></>
            : <><span className="md:hidden">Demo data on this device.</span><span className="hidden md:inline">No database is connected. This runs on demo data stored in this browser.</span></>}
        </p>
        <div className="flex items-center gap-2">
          {admin && (
            <button disabled={busy} onClick={async () => { if (!confirm) { setConfirm(true); return } setBusy(true); await api.resetDemo(); setBusy(false); setConfirm(false) }}
              className="whitespace-nowrap rounded-md px-2.5 py-1 font-semibold underline underline-offset-2 hover:bg-signal/10">
              {busy ? 'Resetting' : confirm ? 'Click again to reset this device’s demo data' : 'Reset demo data'}
            </button>
          )}
          {lost && <button onClick={() => window.location.reload()} className="rounded-md bg-signal px-3 py-1 font-semibold text-ink hover:bg-signal-hover">Try reconnecting</button>}
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const { user, signIn, signOut } = useSession()
  const navigate = useNavigate()
  const offline = useConnection((c) => c.mode === 'offline')
  const { pathname } = useLocation()
  // A new page starts at its top. Going back keeps the place the browser remembers.
  const how = useNavigationType()
  useLayoutEffect(() => { if (how !== 'POP') window.scrollTo(0, 0) }, [pathname, how])
  // The menu belongs to the page it was opened on, so navigating closes it without an effect.
  const [moreAt, setMoreAt] = useState<string | null>(null)
  const more = moreAt === pathname
  const setMore = (v: boolean | ((m: boolean) => boolean)) => setMoreAt((typeof v === 'function' ? v(more) : v) ? pathname : null)
  if (!user) return null
  const items = NAV[user.role]
  // The three map pages (citizen home, worker jobs map, LGU hazard map) are full-bleed: no sidebar, page padding or max width.
  const path = pathname.replace(/\/$/, '')
  const mapPage = user.role === 'citizen' ? ['/citizen', '/citizen/report/new'].includes(path)
    : user.role === 'worker' ? /^\/worker(\/reports\/[^/]+)?$/.test(path)
    : path === '/admin/map'
  const bleed = mapPage

  // A job opened on the worker map is still the map, though its address differs.
  const onMap = (to: string) => mapPage && to === `/${user.role}`

  async function switchTo(email: string, password: string, home: string) {
    await signIn(email, password)
    navigate(home)
  }

  return (
    <div className={cn('app-shell min-h-dvh md:grid md:transition-[grid-template-columns] md:duration-300 md:ease-smooth', bleed ? 'md:grid-cols-[0rem_1fr]' : 'md:grid-cols-[15.5rem_1fr]')}>
      <a href="#main" className="skip-link">Skip to main content</a>
      {/* Always mounted, so on the map the column closes up and the sidebar slides away instead of vanishing. */}
      <aside inert={bleed} aria-hidden={bleed || undefined} className="hidden min-w-0 overflow-hidden bg-brand-800 text-brand-50 md:sticky md:top-0 md:block md:h-dvh md:self-start">
      <div className={cn('flex h-full w-[15.5rem] flex-col overflow-y-auto transition-[opacity,translate] duration-300 ease-smooth', bleed && '-translate-x-6 opacity-0')}>
        <div className="flex items-center justify-between gap-2 pb-6 pl-5 pr-3 pt-5"><Logo tone="light" /><ReloadButton onDark /></div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.9375rem] font-medium text-brand-100 transition-colors hover:bg-white/10 hover:text-white',
                  (isActive || onMap(to)) && 'bg-signal font-bold text-ink hover:bg-signal hover:text-ink',
                )
              }
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/15 p-3">
          <p className="px-3 pb-1 pt-1 text-xs font-medium text-brand-100/80">
            <Repeat className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
            Switch demo account
          </p>
          <div className="flex flex-col gap-0.5">
            {DEMO_ACCOUNTS.filter((a) => a.role !== user.role).map((a) => (
              <button
                key={a.role}
                onClick={() => switchTo(a.email, a.password, ROLE_HOME[a.role])}
                className="rounded-md px-3 py-1.5 text-left text-sm text-brand-100 transition-colors hover:bg-white/10 hover:text-white"
              >
                {ROLE_LABEL[a.role]}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 border-t border-white/15 px-3 pt-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{user.full_name}</p>
              <p className="truncate text-xs text-brand-100/80">{ROLE_LABEL[user.role]}</p>
            </div>
            <button
              onClick={async () => { await signOut(); navigate('/login') }}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-9 place-items-center rounded-md text-brand-100 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <p className="px-3 pt-2 text-[11px] text-brand-100/80">
            {!isLiveBackend ? 'Offline demo data' : offline ? 'Offline: demo data on this device' : 'Connected to Supabase'}
          </p>
        </div>
      </div>
      </aside>

      <div className={cn('flex min-h-dvh min-w-0 flex-col pb-16 md:pb-0', !bleed && 'md:min-h-0')}>
        {(offline || !isLiveBackend) && <OfflineBanner admin={user.role === 'admin'} lost={isLiveBackend} />}
        <header className={cn('sticky top-0 z-20 flex items-center justify-between gap-3 bg-brand-800 px-5 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden', bleed && 'hidden')}>
          <Logo tone="light" />
          <div className="flex min-w-0 items-center gap-1">
            <p className="min-w-0 truncate text-sm text-brand-100">{user.full_name}</p>
            <ReloadButton compact onDark />
            <button onClick={async () => { await signOut(); navigate('/login') }} aria-label="Sign out" className="grid size-11 shrink-0 place-items-center rounded-md text-brand-100 hover:bg-white/10">
              <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className={cn('w-full flex-1', mapPage ? 'relative min-h-[32rem]' : 'mx-auto max-w-[1280px] px-5 py-6 md:px-8 md:py-8')}>
          {mapPage ? <Outlet /> : <div key={pathname} className="transition-[opacity,translate] duration-300 ease-smooth starting:translate-y-2 starting:opacity-0"><Outlet /></div>}
        </main>
      </div>

      {more && <div className="fixed inset-0 z-30 md:hidden" onClick={() => setMore(false)} aria-hidden="true" />}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 bg-brand-800 pb-[env(safe-area-inset-bottom)] md:hidden">
        {more && (
          <ul id="more-nav" className="absolute inset-x-3 bottom-[calc(100%+0.5rem)] rounded-lg border border-line bg-surface p-1.5 shadow-pop transition-[opacity,scale] duration-200 ease-smooth origin-bottom-right starting:scale-95 starting:opacity-0">
            {items.slice(4).map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-ink-2 hover:bg-sunken', isActive && 'bg-signal font-bold text-ink')}>
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />{label}
                </NavLink>
              </li>
            ))}
          </ul>
        )}
        <div className="flex">
          {(items.length > 5 ? items.slice(0, 4) : items).map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-brand-100', (isActive || onMap(to)) && 'font-bold text-signal')}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              <span className="max-w-full truncate px-1">{label}</span>
            </NavLink>
          ))}
          {items.length > 5 && (
            <button onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="more-nav"
              className={cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-brand-100', items.slice(4).some((i) => pathname.startsWith(i.to) && i.to !== '/admin') && 'font-bold text-signal')}>
              <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden="true" />More
            </button>
          )}
        </div>
      </nav>
    </div>
  )
}
