import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { DEMO_ACCOUNTS } from '@/data/accounts'
import { isNetworkError, useConnection } from '@/store/connection'
import type { AppUser, Role } from '@/types'

const MOCK_KEY = 'sigaw.session.v1'

/** The credentials are right, but for another role than the one chosen on the sign-in page. Nobody is signed in. */
export class WrongRoleError extends Error {
  readonly role: Role
  constructor(role: Role) { super(`This is a ${role} account.`); this.role = role }
}

interface SessionState {
  user: AppUser | null
  ready: boolean
  init: () => Promise<void>
  /** With `expected`, an account of another role is refused with a WrongRoleError. */
  signIn: (email: string, password: string, expected?: Role | null) => Promise<AppUser>
  signOut: () => Promise<void>
}

const strip = ({ password: _p, blurb: _b, ...user }: (typeof DEMO_ACCOUNTS)[number]): AppUser => user

async function loadProfile(userId: string): Promise<AppUser | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('app_user').select('*').eq('user_id', userId).maybeSingle()
  if (error) { if (isNetworkError(error)) throw error; return null }
  return (data as AppUser | null) ?? null
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  ready: false,

  async init() {
    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession()
        const user = data.session ? await loadProfile(data.session.user.id) : null
        set({ user, ready: true })
      } catch (e) {
        if (!isNetworkError(e)) throw e
        // Offline at start: fall back to a remembered demo account if there is one.
        useConnection.getState().goOffline()
        const match = DEMO_ACCOUNTS.find((a) => a.user_id === localStorage.getItem(MOCK_KEY))
        set({ user: match ? strip(match) : null, ready: true })
      }
      return
    }
    const saved = localStorage.getItem(MOCK_KEY)
    const match = DEMO_ACCOUNTS.find((a) => a.user_id === saved)
    set({ user: match ? strip(match) : null, ready: true })
  },

  async signIn(email, password, expected) {
    const clean = email.trim().toLowerCase()
    if (supabase && useConnection.getState().mode === 'live') {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password })
        if (error) {
          if (isNetworkError(error)) throw error
          throw new Error('Wrong email or password. Check the demo credentials and try again.')
        }
        const user = await loadProfile(data.user.id)
        if (!user) throw new Error('This account has no SIGAW profile yet. Run the seed script first.')
        if (expected && user.role !== expected) {
          await supabase.auth.signOut({ scope: 'local' }) // only this browser; other devices stay signed in
          throw new WrongRoleError(user.role)
        }
        set({ user })
        return user
      } catch (e) {
        if (!isNetworkError(e)) throw e
        useConnection.getState().goOffline() // fall through to the on-device demo accounts
      }
    }
    const match = DEMO_ACCOUNTS.find((a) => a.email === clean && a.password === password)
    if (!match) throw new Error('Wrong email or password. Check the demo credentials and try again.')
    if (expected && match.role !== expected) throw new WrongRoleError(match.role)
    localStorage.setItem(MOCK_KEY, match.user_id)
    const user = strip(match)
    set({ user })
    return user
  },

  async signOut() {
    if (supabase) await supabase.auth.signOut()
    localStorage.removeItem(MOCK_KEY)
    set({ user: null })
  },
}))
