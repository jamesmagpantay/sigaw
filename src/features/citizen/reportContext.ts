import type { LatLng } from '@/components/AwarenessMap'

export type { LatLng }

/** Shared between the citizen map home and the report form. The pin is the map's center. */
export interface ReportMapContext {
  pin: LatLng | null
  setPicking: (picking: boolean) => void
  focusOn: (p: LatLng, zoom?: number) => void
}
