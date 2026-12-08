import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Loader2 } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ContourArt } from '@/components/ContourArt'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { useSession } from '@/store/session'
import { cn } from '@/lib/cn'

export default function LoginPage() {
  const { user, signIn } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  // Only follow a same-role in-app path, so the link cannot send people elsewhere.
  const dest = (role: keyof typeof ROLE_HOME) => (next && (next === ROLE_HOME[role] || next.startsWith(ROLE_HOME[role] + '/')) ? next : ROLE_HOME[role])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (user) return <Navigate to={dest(user.role)} replace />

  const picked = DEMO_ACCOUNTS.find((a) => a.email === email && a.password === password)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const u = await signIn(email, password)
      navigate(dest(u.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative isolate hidden overflow-hidden bg-brand-700 p-12 text-brand-50 lg:flex lg:flex-col lg:justify-between">
        <ContourArt className="absolute inset-0 -z-10 size-full text-brand-100" />
        <Logo tone="light" className="h-11 self-start" />
        <div className="max-w-md">
          <h1 className="text-[2.75rem] font-bold leading-[1.05] text-white">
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
          <h2 className="text-[1.75rem]">Sign in</h2>
          <p className="mt-1.5 text-ink-2">Choose a demo account to fill the credentials, or type your own.</p>

          <div role="radiogroup" aria-label="Demo accounts" className="mt-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {DEMO_ACCOUNTS.map((a) => {
              const on = picked?.role === a.role
              return (
                <button
                  key={a.role}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => { setEmail(a.email); setPassword(a.password); setError(null) }}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken focus-visible:relative focus-visible:z-10',
                    on && 'bg-brand-50 hover:bg-brand-50',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-full border',
                      on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong',
                    )}
                    aria-hidden="true"
                  >
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{ROLE_LABEL[a.role]}</span>
                    <span className="block text-sm text-ink-2">{a.blurb}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input
                id="email" name="email" type="email" autoComplete="username" required spellCheck={false}
                value={email} onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <input
                id="password" name="password" type="password" autoComplete="current-password" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            {error && (
              <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>
            )}
            <button
              type="submit" disabled={busy || !email || !password}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand-600 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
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
