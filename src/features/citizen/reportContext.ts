import type { LatLng } from '@/components/AwarenessMap'

export type { LatLng }

/** Shared between the citizen map home and the report popup so the pin is placed on the 3D map. */
export interface ReportMapContext {
  pin: LatLng | null
  setPin: (p: LatLng | null) => void
  setPicking: (picking: boolean) => void
  focusOn: (p: LatLng) => void
}
