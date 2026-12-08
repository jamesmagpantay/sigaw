import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { DEMO_ACCOUNTS } from '@/data/accounts'
import type { AppUser } from '@/types'

const MOCK_KEY = 'sigaw.session.v1'

interface SessionState {
  user: AppUser | null
  ready: boolean
  init: () => Promise<void>
  signIn: (email: string, password: string) => Promise<AppUser>
  signOut: () => Promise<void>
}

const strip = ({ password: _p, blurb: _b, ...user }: (typeof DEMO_ACCOUNTS)[number]): AppUser => user

async function loadProfile(userId: string): Promise<AppUser | null> {
  if (!supabase) return null
  const { data } = await supabase.from('app_user').select('*').eq('user_id', userId).maybeSingle()
  return (data as AppUser | null) ?? null
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  ready: false,

  async init() {
    if (supabase) {
      const { data } = await supabase.auth.getSession()
      const user = data.session ? await loadProfile(data.session.user.id) : null
      set({ user, ready: true })
      return
    }
    const saved = localStorage.getItem(MOCK_KEY)
    const match = DEMO_ACCOUNTS.find((a) => a.user_id === saved)
    set({ user: match ? strip(match) : null, ready: true })
  },

  async signIn(email, password) {
    const clean = email.trim().toLowerCase()
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password })
      if (error) throw new Error('Wrong email or password. Check the demo credentials and try again.')
      const user = await loadProfile(data.user.id)
      if (!user) throw new Error('This account has no SIGAW profile yet. Run the seed script first.')
      set({ user })
      return user
    }
    const match = DEMO_ACCOUNTS.find((a) => a.email === clean && a.password === password)
    if (!match) throw new Error('Wrong email or password. Check the demo credentials and try again.')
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
