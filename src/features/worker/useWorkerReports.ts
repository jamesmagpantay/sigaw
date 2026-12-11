import { useEffect, useMemo, useState } from 'react'
import { api, useQuery } from '@/api/hooks'
import type { ReportView } from '@/api'
import type { LatLng } from '@/components/AwarenessMap'
import { haversineMeters } from '@/lib/cluster'
import { inNcr } from '@/lib/mapConfig'
import { cityOfArea, cityOfReport, metersFromArea, NEARBY_M, nearbyBox } from '@/lib/nearby'
import type { AppUser } from '@/types'

/** What a report is to this worker: their job, free to accept, someone else's (or finished), too far away, or in another city. */
export type Standing = 'mine' | 'open' | 'taken' | 'far' | 'other-city'

export function standingOf(r: ReportView, worker: AppUser): Standing {
  if (r.assignment?.worker_id === worker.user_id) return 'mine'
  // Workers cannot read other workers' assignments, so anything past pending that is not theirs is taken.
  if (r.status !== 'pending') return 'taken'
  if (cityOfReport(r) !== cityOfArea(worker.area_id)) return 'other-city'
  return metersFromArea(worker.area_id, r.latitude, r.longitude) <= NEARBY_M ? 'open' : 'far'
}

export const metersBetween = (from: LatLng, r: ReportView) => haversineMeters(from.lat, from.lng, r.latitude, r.longitude)

/** The worker's unfinished jobs, plus every unfinished report in or near their area, in the same city. */
export function useWorkerReports(worker: AppUser, here: LatLng | null) {
  const { data, error, reload } = useQuery(async () => {
    const bbox = nearbyBox(worker.area_id)
    const [own, around] = await Promise.all([
      api.listReports({ worker_id: worker.user_id }),
      bbox ? api.listReportsInViewport({ bbox, zoom: 14, status: ['pending', 'assigned', 'in_progress'] }) : [],
    ])
    // A worker who finished their part has nothing left to do, even while teammates are still working.
    const jobs = own.filter((r) => r.status !== 'resolved' && standingOf(r, worker) === 'mine' && !r.assignment?.resolved_at)
    const ids = new Set(jobs.map((r) => r.report_id))
    const near = around.filter((r) => !ids.has(r.report_id) && cityOfReport(r) === cityOfArea(worker.area_id) && metersFromArea(worker.area_id, r.latitude, r.longitude) <= NEARBY_M)
    return { jobs, near }
  }, [worker.user_id, worker.area_id])

  return useMemo(() => {
    // Work already started comes first, then the longest waiting.
    const jobs = [...(data?.jobs ?? [])].sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress') || a.created_at.localeCompare(b.created_at))
    const rank = (r: ReportView) => (here ? metersBetween(here, r) : metersFromArea(worker.area_id, r.latitude, r.longitude))
    const open = (data?.near ?? []).filter((r) => standingOf(r, worker) === 'open').sort((a, b) => rank(a) - rank(b) || a.created_at.localeCompare(b.created_at))
    return { jobs, open, all: data ? [...data.jobs, ...data.near] : [], loaded: !!data, error, reload }
  }, [data, error, reload, here, worker])
}

/** The device's position when allowed and inside Metro Manila, otherwise null. Only used to show and sort by distance. */
export function usePosition(): LatLng | null {
  const [at, setAt] = useState<LatLng | null>(null)
  useEffect(() => {
    if (!('geolocation' in navigator)) return
    let live = true
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { if (live && inNcr(coords.longitude, coords.latitude)) setAt({ lat: coords.latitude, lng: coords.longitude }) },
      () => { /* denied or unavailable: the list falls back to area order */ },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60_000 },
    )
    return () => { live = false }
  }, [])
  return at
}
