import { useEffect, useState } from 'react'
import type * as maplibregl from 'maplibre-gl'
import { bboxOf } from '@/components/mapKit'
import { loadViewport } from '@/lib/viewport'
import { useDataVersion } from '@/store/dataVersion'
import type { ReportView } from '@/api'
import type { ReportStatus } from '@/types'

/** Reports inside the visible map bounds, refetched (debounced 250 ms) after each pan or zoom and after any write. */
export function useViewportReports(map: maplibregl.Map | null, enabled: boolean, status: ReportStatus[] | undefined, areaId: string | undefined): ReportView[] {
  const version = useDataVersion((s) => s.version)
  const [rows, setRows] = useState<ReportView[]>([])
  const statusKey = status?.join(',') ?? ''

  useEffect(() => {
    if (!map || !enabled) return
    let live = true
    let seq = 0
    let timer: number | undefined
    const run = () => {
      const mine = ++seq
      loadViewport(bboxOf(map), map.getZoom(), { status: statusKey ? (statusKey.split(',') as ReportStatus[]) : undefined, areaId })
        .then((r) => { if (live && mine === seq) setRows(r) })
        .catch(() => { /* keep the last good result; the next move retries */ })
    }
    const onMove = () => { window.clearTimeout(timer); timer = window.setTimeout(run, 250) }
    map.on('moveend', onMove)
    run()
    return () => { live = false; window.clearTimeout(timer); map.off('moveend', onMove) }
  }, [map, enabled, statusKey, areaId, version])

  return rows
}
