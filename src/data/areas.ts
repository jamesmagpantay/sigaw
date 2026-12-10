import type { Area } from '@/types'

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const AREA_IDS = {
  oldStaMesa: id(1),
  pupVMapa: id(2),
  purezaMagsaysay: id(3),
  auroraTeresa: id(4),
  maybunga: id(5),
  rosario: id(6),
  cubao: id(7),
  diliman: id(8),
  concepcion: id(9),
  riverbanks: id(10),
  poblacion: id(11),
  guadalupe: id(12),
  bgc: id(13),
  pateros: id(14),
} as const

export interface AreaGeo extends Area {
  /** [south, west, north, east]. Demo zones, not official barangay boundaries. */
  bounds: [number, number, number, number]
}

const S = 14.5935, N = 14.6115, W = 121.0045, E = 121.0285
const MID_LAT = (S + N) / 2, MID_LNG = (W + E) / 2

export const AREAS: AreaGeo[] = [
  { area_id: AREA_IDS.oldStaMesa, area_name: 'Old Sta. Mesa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [S, W, MID_LAT, MID_LNG] },
  { area_id: AREA_IDS.pupVMapa, area_name: 'PUP and V. Mapa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [S, MID_LNG, MID_LAT, E] },
  { area_id: AREA_IDS.purezaMagsaysay, area_name: 'Pureza and Magsaysay', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [MID_LAT, W, N, MID_LNG] },
  { area_id: AREA_IDS.auroraTeresa, area_name: 'Aurora and Teresa', city_muni: 'Manila', lgu_name: 'City of Manila', bounds: [MID_LAT, MID_LNG, N, E] },
  ...(
    [
      [AREA_IDS.maybunga, 'Maybunga', 'Pasig', 14.5700, 121.0900],
      [AREA_IDS.rosario, 'Rosario', 'Pasig', 14.5880, 121.0900],
      [AREA_IDS.cubao, 'Cubao', 'Quezon City', 14.6200, 121.0520],
      [AREA_IDS.diliman, 'Diliman', 'Quezon City', 14.6540, 121.0500],
      [AREA_IDS.concepcion, 'Concepcion', 'Marikina', 14.6540, 121.1060],
      [AREA_IDS.riverbanks, 'Riverbanks', 'Marikina', 14.6310, 121.0990],
      [AREA_IDS.poblacion, 'Poblacion', 'Makati', 14.5640, 121.0300],
      [AREA_IDS.guadalupe, 'Guadalupe', 'Makati', 14.5650, 121.0450],
      [AREA_IDS.bgc, 'BGC', 'Taguig', 14.5500, 121.0450],
      [AREA_IDS.pateros, 'Pateros border', 'Taguig', 14.5440, 121.0720],
    ] as const
  ).map(([area_id, area_name, city_muni, lat, lng]): AreaGeo => ({
    area_id, area_name, city_muni, lgu_name: city_muni === 'Quezon City' ? 'Quezon City Government' : `City of ${city_muni}`,
    bounds: [lat - 0.006, lng - 0.006, lat + 0.006, lng + 0.006],
  })),
]

export const MAP_CENTER: [number, number] = [MID_LAT, MID_LNG]

/** Same job as the PostGIS route_report() trigger, for the offline adapter. */
export function routeToArea(lat: number, lng: number): string | null {
  const hit = AREAS.find(({ bounds: [s, w, n, e] }) => lat >= s && lat <= n && lng >= w && lng <= e)
  return hit?.area_id ?? null
}
