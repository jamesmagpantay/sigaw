/** Shared map constants. No map-library imports, so data and API code can use them too. */

/** Keyless OpenFreeMap vector style; MapTiler is used instead when VITE_MAPTILER_KEY is set. */
const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined
export const STYLE_URL = KEY
  ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${KEY}`
  : 'https://tiles.openfreemap.org/styles/liberty'

/** Metro Manila (NCR) as [[west, south], [east, north]]. */
export const NCR_BOUNDS: [[number, number], [number, number]] = [[120.88, 14.33], [121.16, 14.80]]
/** Fallback camera center [lng, lat]: Sta. Mesa, Manila. */
export const STA_MESA_CENTER: [number, number] = [121.0115, 14.5995]

export const PITCH_3D = 55
export const BEARING_3D = -15
export const MIN_ZOOM = 10
/** Below this zoom the map shows clustered centroids with counts; at or above it, individual pins. */
export const LOD_ZOOM = 13.5

export const inNcr = (lng: number, lat: number): boolean =>
  lng >= NCR_BOUNDS[0][0] && lng <= NCR_BOUNDS[1][0] && lat >= NCR_BOUNDS[0][1] && lat <= NCR_BOUNDS[1][1]
