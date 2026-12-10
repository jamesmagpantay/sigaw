import { create } from 'zustand'
import { useDataVersion } from '@/store/dataVersion'
import type { ReportView } from '@/api'

/**
 * Viewport results already fetched, so panning back over visited ground makes no request.
 * Any write bumps the data version, which empties the cache.
 */
const useCache = create<{ version: number; rows: Record<string, ReportView[]> }>(() => ({ version: -1, rows: {} }))

export const viewportCache = {
  get(key: string): ReportView[] | undefined {
    const c = useCache.getState()
    return c.version === useDataVersion.getState().version ? c.rows[key] : undefined
  },
  set(key: string, rows: ReportView[]): void {
    const version = useDataVersion.getState().version
    useCache.setState((c) => ({ version, rows: { ...(c.version === version ? c.rows : {}), [key]: rows } }))
  },
}
