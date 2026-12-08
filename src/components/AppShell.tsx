import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Repeat } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { NAV } from '@/lib/nav'
import { cn } from '@/lib/cn'
import { useSession } from '@/store/session'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { isLiveBackend } from '@/lib/supabase'

export function AppShell() {
  const { user, signIn, signOut } = useSession()
  const navigate = useNavigate()
  if (!user) return null
  const items = NAV[user.role]

  async function switchTo(email: string, password: string, home: string) {
    await signIn(email, password)
    navigate(home)
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15.5rem_1fr]">
      <aside className="hidden flex-col border-r border-line bg-surface md:flex">
        <div className="px-5 pb-4 pt-5"><Logo /></div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:bg-sunken',
                  isActive && 'bg-brand-100 font-semibold text-brand-800 hover:bg-brand-100',
                )
              }
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <p className="px-3 pb-1 pt-1 text-xs font-medium text-ink-3">
            <Repeat className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
            Switch demo account
          </p>
          <div className="flex flex-col gap-0.5">
            {DEMO_ACCOUNTS.filter((a) => a.role !== user.role).map((a) => (
              <button
                key={a.role}
                onClick={() => switchTo(a.email, a.password, ROLE_HOME[a.role])}
                className="rounded-md px-3 py-1.5 text-left text-sm text-ink-2 transition-colors hover:bg-sunken"
              >
                {ROLE_LABEL[a.role]}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 border-t border-line px-3 pt-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.full_name}</p>
              <p className="truncate text-xs text-ink-3">{ROLE_LABEL[user.role]}</p>
            </div>
            <button
              onClick={async () => { await signOut(); navigate('/login') }}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-sunken"
            >
              <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <p className="px-3 pt-2 text-[11px] text-ink-3">
            {isLiveBackend ? 'Connected to Supabase' : 'Offline demo data'}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-16 md:pb-0">
        <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface md:hidden"
      >
        {items.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-3',
                isActive && 'text-brand-700',
              )
            }
          >
            <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
            <span className="max-w-full truncate px-1">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
