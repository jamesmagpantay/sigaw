import { AREAS } from '@/data/areas'
import { haversineMeters } from '@/lib/cluster'

/** Workers see and can accept reports inside their area and up to this far outside it, within the same city (kept in step with accept_report() in schema.sql). */
export const NEARBY_M = 1000

/** Meters from a point to the edge of an area: 0 inside it, Infinity when the area is unknown. */
export function metersFromArea(areaId: string | null, lat: number, lng: number): number {
  const area = AREAS.find((a) => a.area_id === areaId)
  if (!area) return Infinity
  const [s, w, n, e] = area.bounds
  return haversineMeters(lat, lng, Math.min(n, Math.max(s, lat)), Math.min(e, Math.max(w, lng)))
}

export const cityOfArea = (areaId: string | null): string | null => AREAS.find((a) => a.area_id === areaId)?.city_muni ?? null

/** The city a report belongs to: its zone's city, or the nearest zone's when it falls between zones (same rule as report_city() in schema.sql). */
export function cityOfReport(r: { area_id: string | null; latitude: number; longitude: number }): string | null {
  const meters = (id: string) => metersFromArea(id, r.latitude, r.longitude)
  return cityOfArea(r.area_id) ?? [...AREAS].sort((a, b) => meters(a.area_id) - meters(b.area_id))[0]?.city_muni ?? null
}

/** [west, south, east, north] around an area, including the nearby margin. */
export function nearbyBox(areaId: string | null): [number, number, number, number] | null {
  const area = AREAS.find((a) => a.area_id === areaId)
  if (!area) return null
  const [s, w, n, e] = area.bounds
  const dLat = NEARBY_M / 111_320
  const dLng = dLat / Math.cos((s * Math.PI) / 180)
  return [w - dLng, s - dLat, e + dLng, n + dLat]
}

export const formatMeters = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`)
