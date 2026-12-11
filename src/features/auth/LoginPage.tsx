import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Info, Loader2 } from 'lucide-react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const wide = () => window.matchMedia('(min-width: 1024px)').matches
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms))
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { useSession, WrongRoleError } from '@/store/session'
import { cn } from '@/lib/cn'
import type { Role } from '@/types'
import { RoleScene } from './RoleScene'

/** A demo account. Picking it gives a small bounce and opens that role's scene inside the card. */
/** Delay for the entrance animation (.enter in index.css). */
const d = (sec: number) => ({ '--d': `${sec}s` }) as CSSProperties

function RoleCard({ account: a, on, tab, onPick }: { account: (typeof DEMO_ACCOUNTS)[number]; on: boolean; tab: boolean; onPick: () => void }) {
  // Each pick starts the scene from its beginning; while the card closes the scene just holds still.
  const [run, setRun] = useState({ on, n: 0 })
  if (run.on !== on) setRun({ on, n: on ? run.n + 1 : run.n })
  return (
    <button type="button" role="radio" aria-checked={on} tabIndex={tab ? 0 : -1} onClick={onPick}
      className={cn('block w-full overflow-hidden text-left transition-colors duration-200 ease-smooth',
        on ? 'role-bounce bg-brand-50' : 'hover:bg-sunken')}>
      <span className="flex items-center gap-4 px-4 py-4">
        <span aria-hidden="true" className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors duration-200', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong')}>
          {on && <Check className="size-3.5 transition-[scale,opacity] duration-200 ease-out-expo starting:scale-50 starting:opacity-0" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold leading-tight">{ROLE_LABEL[a.role]}</span>
          <span className={'block text-sm text-ink-2'}>{a.blurb}</span>
        </span>
      </span>
      <span className={cn('grid transition-[grid-template-rows] duration-300 ease-smooth', on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <span className="block overflow-hidden">
          <span className={cn('block pb-4 pl-[3.25rem] pr-4 transition-[opacity,translate] duration-300 ease-smooth', on ? 'translate-y-0 opacity-100 delay-100' : '-translate-y-1 opacity-0')}>
            {run.n > 0 && <RoleScene key={run.n} role={a.role} playing={on} />}
          </span>
        </span>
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
  const pick = (a: (typeof DEMO_ACCOUNTS)[number]) => { setPicked(a.role); setEmail(a.email); setPassword(a.password); clear() }
  function onGroupKey(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key]
    if (!step) return
    const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
    const at = radios.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    e.preventDefault()
    const to = (at + step + radios.length) % radios.length
    pick(DEMO_ACCOUNTS[to]); radios[to].focus()
  }
  const [error, setError] = useState<string | null>(null)
  const [actual, setActual] = useState<Role | null>(null) // the account's role, when it is not the one picked
  // Signing in works: the flooded street is wiped clear before the app opens. `leaving` keeps this page up meanwhile.
  const [leaving, setLeaving] = useState(false)
  const [cleared, setCleared] = useState(false)

  if (user && !leaving) return <Navigate to={dest(user.role)} replace />

  const clear = () => { setError(null); setActual(null) }

  async function enter(role: Role | null) {
    if (busy) return
    setBusy(true)
    setLeaving(true)
    clear()
    try {
      const u = await signIn(email, password, role)
      if (wide() && !reduced()) { setCleared(true); await wait(1300) }
      navigate(dest(u.role), { replace: true })
    } catch (err) {
      setLeaving(false)
      if (err instanceof WrongRoleError) setActual(err.role)
      else setError(err instanceof Error ? err.message : 'Could not sign in. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="enter-curtain relative hidden overflow-hidden bg-brand-800 lg:block">
        <img src="/landing/hero-before.jpg" alt="A Manila street under knee-deep floodwater, with people wading past a school wall" width="1600" height="900" decoding="async" className="enter-photo absolute inset-0 size-full object-cover" style={{ objectPosition: '50% 60%' }} />
        <img src="/landing/hero-after.jpg" alt="" width="1600" height="1200" decoding="async" loading="eager" aria-hidden="true" className="absolute inset-0 size-full object-cover"
          style={{ objectPosition: '50% 60%', clipPath: `inset(0 ${cleared ? 0 : 100}% 0 0)`, transition: 'clip-path 1.2s var(--ease-out-expo)' }} />
        <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-white/90" style={{ left: cleared ? '100%' : '0%', opacity: cleared ? 1 : 0, transition: 'left 1.2s var(--ease-out-expo)' }} />
        {/* A scrim keeps the type legible while the street stays visible. */}
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_58_49/0.94),rgb(8_58_49/0.6)_34%,rgb(8_58_49/0.1)_62%,rgb(8_58_49/0.45))]" />
        <Link to="/" aria-label="SIGAW home" className="enter absolute left-10 top-8" style={d(0.5)}><Logo tone="light" className="h-10" /></Link>
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <h1 style={d(0.65)} className="enter max-w-[16ch] text-balance text-[clamp(2.5rem,3.8vw,3.5rem)] font-bold leading-[1.04] tracking-[-0.02em]">Report it. Watch it get fixed.</h1>
          <p style={d(0.8)} className="enter mt-5 max-w-[44ch] text-lg leading-relaxed text-brand-100">A photo and a pin go to the crew for your area. They come back with proof.</p>
          <p style={d(0.95)} className="enter mt-8 max-w-[60ch] text-xs text-brand-100/80">Demo build for Sta. Mesa, Manila: reports and people are sample data. Photo: flooded Quiapo street by Michael Peronce, CC BY-SA 4.0, via Wikimedia Commons.</p>
        </div>
      </section>

      <main id="main" className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />
          <h2 style={d(0.4)} className="enter text-[2.25rem] font-bold tracking-[-0.025em]">Sign in</h2>
          <p style={d(0.5)} className="enter mt-2 text-lg text-ink-2">Choose a demo account to fill the credentials, or type your own.</p>

          {/* One tab stop for the group; the arrow keys move between accounts, as a radio group does. */}
          <div role="radiogroup" aria-label="Demo accounts" className="mt-8 divide-y divide-line border-y border-line" onKeyDown={onGroupKey}>
            {DEMO_ACCOUNTS.map((a, i) => {
              const on = picked === a.role
              return <div key={a.role} className="enter" style={d(0.6 + i * 0.1)}><RoleCard account={a} on={on} tab={picked ? on : i === 0} onPick={() => pick(a)} /></div>
            })}
          </div>

          <form onSubmit={(e: FormEvent) => { e.preventDefault(); void enter(picked) }} className="mt-6 space-y-4" noValidate>
            <div className="enter" style={d(0.95)}>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input
                id="email" name="email" type="email" inputMode="email" autoComplete="username" required spellCheck={false}
                value={email} onChange={(e) => { setEmail(e.target.value); clear() }}
                className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <div className="enter" style={d(1.05)}>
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
              type="submit" disabled={busy || !email || !password} style={d(1.15)}
              className="enter flex h-12 w-full items-center justify-center gap-2 rounded-md bg-signal text-base font-bold text-ink ring-1 ring-inset ring-brand-800/25 transition-colors hover:bg-signal-hover disabled:cursor-not-allowed disabled:opacity-50"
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
