import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Info, Loader2, MapPin } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui'
import { DEMO_ACCOUNTS, ROLE_HOME, ROLE_LABEL } from '@/data/accounts'
import { useSession, WrongRoleError } from '@/store/session'
import { cn } from '@/lib/cn'
import type { Role } from '@/types'
import { RoleScene } from './RoleScene'
import { Rings } from '@/features/landing/Parts'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms))

/**
 * The sign-in page tells the product's story: a flooded street, a pin with a shout spreading from it, and the same street cleared.
 * `x` is how much of the flooded photo still shows from the left. It opens most of the way, and signing in wipes the street clear.
 */
function StreetPane({ x, className }: { x: number; className?: string }) {
  const move = '1.4s var(--ease-out-expo)'
  return (
    <section className={cn('relative isolate overflow-hidden bg-brand-800', className)}>
      <img src="/landing/hero-before.jpg" alt="A Manila street under knee-deep floodwater, with people wading past a school wall" width="1600" height="900" decoding="async" fetchPriority="high" className="absolute inset-0 size-full object-cover" style={{ objectPosition: '50% 60%' }} />
      <img src="/landing/hero-after.jpg" alt="The same kind of street, dry, with clear gutters and a crosswalk" width="1600" height="1200" decoding="async" className="absolute inset-0 size-full object-cover" style={{ objectPosition: '50% 60%', clipPath: `inset(0 0 0 ${x}%)`, transition: `clip-path ${move}` }} />
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_58_49/0.9),rgb(8_58_49/0.5)_30%,rgb(8_58_49/0)_58%,rgb(8_58_49/0.4))]" />
      {/* The pin where flooded meets cleared; its rings are the shout. */}
      <div aria-hidden="true" className="absolute inset-y-0 w-0" style={{ left: `${x}%`, transition: `left ${move}` }}>
        <span className="absolute inset-y-0 -left-px w-0.5 bg-[linear-gradient(to_bottom,rgb(255_255_255/0.85)_52%,transparent_72%)]" />
        <span className="absolute left-0 top-[42%] grid size-60 -translate-x-1/2 -translate-y-1/2 place-items-center">
          <Rings pulse className="absolute inset-0 size-full text-white" />
          <span className="relative grid size-11 place-items-center rounded-full bg-signal text-ink shadow-pop ring-2 ring-white"><MapPin className="size-5" strokeWidth={2.25} /></span>
        </span>
      </div>
      <Link to="/" aria-label="SIGAW home" className="absolute left-6 top-6 md:left-10 md:top-8"><Logo tone="light" className="h-9 md:h-10" /></Link>
      <div className="absolute inset-x-0 bottom-0 hidden p-10 text-white lg:block">
        <h1 className="max-w-[14ch] text-balance text-[clamp(2.75rem,4.4vw,4.5rem)] font-bold leading-[1.0] tracking-[-0.025em]">Report it. Watch it get fixed.</h1>
        <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-brand-100">A photo and a pin go to the crew for your area. They come back with proof.</p>
        <p className="mt-8 max-w-[60ch] text-xs text-brand-100/85">Demo build for Sta. Mesa, Manila: reports and people are sample data. Photos: Quiapo street by Michael Peronce and Old Sta. Mesa Street by Ralff Nestor Nacor, CC BY-SA 4.0, via Wikimedia Commons.</p>
      </div>
    </section>
  )
}

/** A demo account. Picking it gives a small bounce and opens that role's scene inside the card. */
function RoleCard({ account: a, on, onPick }: { account: (typeof DEMO_ACCOUNTS)[number]; on: boolean; onPick: () => void }) {
  // Each pick starts the scene from its beginning; while the card closes the scene just holds still.
  const [run, setRun] = useState({ on, n: 0 })
  if (run.on !== on) setRun({ on, n: on ? run.n + 1 : run.n })
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick}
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
  // How much flooded street still shows. Opens at 100, settles at 62, and goes to 0 when signing in works.
  const [x, setX] = useState(100)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setX(62), 80); return () => window.clearTimeout(t) }, [])

  if (user && !leaving) return <Navigate to={dest(user.role)} replace />

  const clear = () => { setError(null); setActual(null) }

  async function enter(role: Role | null) {
    if (busy) return
    setBusy(true)
    setLeaving(true) // keeps this page up while the street clears
    clear()
    try {
      const u = await signIn(email, password, role)
      setX(0)
      await wait(reduced() ? 0 : 1100)
      navigate(dest(u.role), { replace: true })
    } catch (err) {
      setLeaving(false)
      if (err instanceof WrongRoleError) setActual(err.role)
      else setError(err instanceof Error ? err.message : 'Could not sign in. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <StreetPane x={x} className="h-52 sm:h-64 lg:h-auto" />

      <main id="main" className="flex items-center justify-center px-5 py-10 lg:min-h-dvh">
        <div className="w-full max-w-md">
          <h2 className="text-[2.25rem] font-bold tracking-[-0.025em]">Sign in</h2>
          <p className="mt-2 text-lg text-ink-2">Choose a demo account to fill the credentials, or type your own.</p>

          <div role="radiogroup" aria-label="Demo accounts" className="mt-8 divide-y divide-line border-y border-line">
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
