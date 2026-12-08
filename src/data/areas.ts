import type { Area } from '@/types'

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const AREA_IDS = {
  oldStaMesa: id(1),
  pupVMapa: id(2),
  purezaMagsaysay: id(3),
  auroraTeresa: id(4),
} as const

export interface AreaGeo extends Area {
  /** [south, west, north, east]. Demo zones for Sta. Mesa, not official barangay boundaries. */
  bounds: [number, number, number, number]
}

const S = 14.5935, N = 14.6115, W = 121.0045, E = 121.0285
const MID_LAT = (S + N) / 2, MID_LNG = (W + E) / 2

export const AREAS: AreaGeo[] = [
  { area_id: AREA_IDS.oldStaMesa, area_name: 'Old Sta. Mesa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [S, W, MID_LAT, MID_LNG] },
  { area_id: AREA_IDS.pupVMapa, area_name: 'PUP and V. Mapa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [S, MID_LNG, MID_LAT, E] },
  { area_id: AREA_IDS.purezaMagsaysay, area_name: 'Pureza and Magsaysay', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [MID_LAT, W, N, MID_LNG] },
  { area_id: AREA_IDS.auroraTeresa, area_name: 'Aurora and Teresa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [MID_LAT, MID_LNG, N, E] },
]

export const MAP_CENTER: [number, number] = [MID_LAT, MID_LNG]

/** Same job as the PostGIS route_report() trigger, for the offline adapter. */
export function routeToArea(lat: number, lng: number): string | null {
  const hit = AREAS.find(({ bounds: [s, w, n, e] }) => lat >= s && lat <= n && lng >= w && lng <= e)
  return hit?.area_id ?? null
}
