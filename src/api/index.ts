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
 * Without keys it is the demo data from the start. Writes are never replayed on the device after a failure.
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
        useDataVersion.getState().bump()
        // A read can be answered from the on-device demo data. A write must not be: the server may already have it,
        // and a copy kept only on this device would look saved while nobody else ever sees it.
        if (!isRead(key)) throw new Error('The server did not answer, so this may not have been saved. Check your connection, look at the screen to see whether it went through, and try again if it did not.')
        useConnection.getState().goOffline()
        return local(...args)
      }
    }
    return isRead(key) ? (...args: unknown[]) => tracked(() => call(...args)) : call
  },
})
export type { ReportView, WorkerView, PayrollView, NewReport, NewAlert } from '@/api/types'
