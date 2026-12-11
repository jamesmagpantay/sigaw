import type { Api } from '@/api/types'
import { mockApi } from '@/api/mock'
import { supabaseApi } from '@/api/supabase'
import { isLiveBackend } from '@/lib/supabase'
import { tracked } from '@/store/activity'
import { isNetworkError, useConnection } from '@/store/connection'
import { useDataVersion } from '@/store/dataVersion'

const TIMEOUT_MS = 12_000
const withTimeout = <T,>(p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Request timed out')), TIMEOUT_MS))])

const isRead = (key: string) => /^(list|get)/.test(key)

type Fn = (...args: unknown[]) => Promise<unknown>

/**
 * Screens only ever import `api`. With Supabase keys it talks to Supabase; if the network fails it switches,
 * for the rest of the session, to the on-device demo data so a live demo keeps working.
 * Without keys it is the demo data from the start.
 */
export const api: Api = new Proxy({} as Api, {
  get(_, key: string) {
    const call = async (...args: unknown[]) => {
      const local = (mockApi as unknown as Record<string, Fn>)[key]
      if (!isLiveBackend || useConnection.getState().mode === 'offline') return local(...args)
      try {
        return await withTimeout((supabaseApi as unknown as Record<string, Fn>)[key](...args))
      } catch (e) {
        if (!isNetworkError(e)) throw e
        useConnection.getState().goOffline()
        useDataVersion.getState().bump()
        return local(...args)
      }
    }
    return isRead(key) ? (...args: unknown[]) => tracked(() => call(...args)) : call
  },
})
export type { ReportView, WorkerView, PayrollView, NewReport, NewAlert } from '@/api/types'
