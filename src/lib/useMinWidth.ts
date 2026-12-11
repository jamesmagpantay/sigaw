import { useCallback, useSyncExternalStore } from 'react'

/** True while the window is at least `px` wide. */
export function useMinWidth(px: number): boolean {
  const query = `(min-width: ${px}px)`
  const subscribe = useCallback((notify: () => void) => {
    const m = window.matchMedia(query)
    m.addEventListener('change', notify)
    return () => m.removeEventListener('change', notify)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
