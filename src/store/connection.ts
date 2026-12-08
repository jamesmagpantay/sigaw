import { create } from 'zustand'

/** 'offline' means the app switched to the on-device demo data after a network failure. */
export const useConnection = create<{ mode: 'live' | 'offline'; goOffline: () => void }>((set) => ({
  mode: 'live',
  goOffline: () => set({ mode: 'offline' }),
}))

const NET = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed out|timeout|err_internet|err_network/i

export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? '')
  return NET.test(msg) || /AuthRetryableFetchError/.test(msg)
}
