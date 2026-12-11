import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Info, Loader2 } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui'
import { ContourArt } from '@/components/ContourArt'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { useSession, WrongRoleError } from '@/store/session'
import { cn } from '@/lib/cn'
import type { Role } from '@/types'
import { RoleScene } from './RoleScene'

/** A demo account. Picking it gives a small bounce and opens that role's scene inside the card. */
function RoleCard({ account: a, on, onPick }: { account: (typeof DEMO_ACCOUNTS)[number]; on: boolean; onPick: () => void }) {
  // Each pick starts the scene from its beginning; while the card closes the scene just holds still.
  const [run, setRun] = useState({ on, n: 0 })
  if (run.on !== on) setRun({ on, n: on ? run.n + 1 : run.n })
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick}
      className={cn('block w-full overflow-hidden rounded-lg border text-left transition-[background-color,border-color] duration-200 ease-smooth',
        on ? 'role-bounce border-brand-600 bg-brand-50' : 'border-line bg-surface hover:bg-sunken')}>
      <span className="flex items-center gap-3 px-4 py-3">
        <span aria-hidden="true" className={cn('grid size-5 shrink-0 place-items-center rounded-full border transition-colors duration-200', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong')}>
          {on && <Check className="size-3.5 transition-[scale,opacity] duration-200 ease-out-expo starting:scale-50 starting:opacity-0" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{ROLE_LABEL[a.role]}</span>
          <span className="block text-sm text-ink-2">{a.blurb}</span>
        </span>
      </span>
      <span className={cn('grid transition-[grid-template-rows] duration-300 ease-smooth', on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <span className="block overflow-hidden">{run.n > 0 && <RoleScene key={run.n} role={a.role} playing={on} />}</span>
      </span>
    </button>
  )
}

export default function LoginPage() {
  const { user, signIn } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  // Only follow a same-role in-app path, so the link cannot send people elsewhere.
  const dest = (role: keyof typeof ROLE_HOME) => (next && (next === ROLE_HOME[role] || next.startsWith(ROLE_HOME[role] + '/')) ? next : ROLE_HOME[role])
  // The role card last tapped. Typing other credentials keeps it, and an account of another role is pointed out.
  const [picked, setPicked] = useState<Role | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actual, setActual] = useState<Role | null>(null) // the account's role, when it is not the one picked

  if (user) return <Navigate to={dest(user.role)} replace />

  const clear = () => { setError(null); setActual(null) }

  async function enter(role: Role | null) {
    if (busy) return
    setBusy(true)
    clear()
    try {
      const u = await signIn(email, password, role)
      navigate(dest(u.role), { replace: true })
    } catch (err) {
      if (err instanceof WrongRoleError) setActual(err.role)
      else setError(err instanceof Error ? err.message : 'Could not sign in. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative isolate hidden overflow-hidden bg-brand-800 p-12 text-brand-50 lg:flex lg:flex-col lg:justify-between">
        <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100" />
        <Logo tone="light" className="h-11 self-start" />
        <div className="max-w-md">
          <h1 className="text-balance text-[clamp(2.75rem,4.4vw,3.75rem)] font-bold leading-[1.02] tracking-[-0.02em] text-white">
            Spotted by neighbors. Fixed by the LGU.
          </h1>
          <p className="mt-5 text-lg text-brand-100">
            Residents report clogged drains and overgrown lots with a photo and a pin. The report goes to the crew
            responsible for that area, and comes back with proof.
          </p>
        </div>
        <p className="text-sm text-brand-100">Demo build for Sta. Mesa, Manila. All reports and people are sample data.</p>
      </section>

      <main id="main" className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />
          <h2 className="text-[2.25rem] font-bold tracking-[-0.025em]">Sign in</h2>
          <p className="mt-2 text-lg text-ink-2">Choose a demo account to fill the credentials, or type your own.</p>

          <div role="radiogroup" aria-label="Demo accounts" className="mt-6 space-y-2.5">
            {DEMO_ACCOUNTS.map((a) => {
              const on = picked === a.role
              return <RoleCard key={a.role} account={a} on={on} onPick={() => { setPicked(a.role); setEmail(a.email); setPassword(a.password); clear() }} />
            })}
          </div>

          <form onSubmit={(e: FormEvent) => { e.preventDefault(); void enter(picked) }} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input
                id="email" name="email" type="email" autoComplete="username" required spellCheck={false}
                value={email} onChange={(e) => { setEmail(e.target.value); clear() }}
                className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <input
                id="password" name="password" type="password" autoComplete="current-password" required
                value={password} onChange={(e) => { setPassword(e.target.value); clear() }}
                className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            {error && (
              <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>
            )}
            {actual && picked && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-line bg-surface py-2 pl-3 pr-2 text-sm transition-[opacity,translate] duration-200 ease-smooth starting:-translate-y-1 starting:opacity-0">
                <span className="flex items-center gap-2"><Info className="size-4 shrink-0 text-ink-2" aria-hidden="true" /><span>This is {actual === 'admin' ? 'an' : 'a'} <strong>{ROLE_LABEL[actual]}</strong> account, not {picked === 'admin' ? 'an' : 'a'} {ROLE_LABEL[picked]} one.</span></span>
                {/* Keeps what was typed, unlike tapping the card, which fills in that role's demo account. */}
                <Button variant="quiet" onClick={() => { setPicked(actual); void enter(actual) }} type="button">Continue as {ROLE_LABEL[actual]}</Button>
              </div>
            )}
            <button
              type="submit" disabled={busy || !email || !password}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-signal text-base font-bold text-ink ring-1 ring-inset ring-brand-800/25 transition-colors hover:bg-signal-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {busy ? 'Signing in' : 'Sign in'}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
