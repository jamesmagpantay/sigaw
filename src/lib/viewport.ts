import { api } from '@/api'
import { viewportCache } from '@/store/viewportCache'
import { LOD_ZOOM } from '@/lib/mapConfig'
import type { ReportView, ViewportQuery } from '@/api/types'

type Bbox = ViewportQuery['bbox']

/** Snap the bounds outward to a grid, so small pans land on the same (cached) request. */
function snap(bbox: Bbox, step: number): Bbox {
  const r = (v: number) => +v.toFixed(4)
  return [r(Math.floor(bbox[0] / step) * step), r(Math.floor(bbox[1] / step) * step), r(Math.ceil(bbox[2] / step) * step), r(Math.ceil(bbox[3] / step) * step)]
}

export async function loadViewport(bbox: Bbox, zoom: number, filter: Pick<ViewportQuery, 'status' | 'areaId'> = {}): Promise<ReportView[]> {
  const detailed = zoom >= LOD_ZOOM
  const box = snap(bbox, detailed ? 0.02 : 0.1)
  const key = [detailed ? 'd' : 'o', box.join(','), (filter.status ?? []).join('+'), filter.areaId ?? ''].join('|')
  const hit = viewportCache.get(key)
  if (hit) return hit
  const rows = await api.listReportsInViewport({ bbox: box, zoom: detailed ? 14 : 11, ...filter })
  viewportCache.set(key, rows)
  return rows
}
