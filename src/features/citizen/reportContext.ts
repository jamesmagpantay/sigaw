import type { LatLng } from '@/components/AwarenessMap'

export type { LatLng }

/** Shared between the citizen map home and the report popup so the pin is placed on the 3D map. */
export interface ReportMapContext {
  pin: LatLng | null
  setPin: (p: LatLng | null) => void
  /** Where the reporter is right now (the impact stretches here when the hazard was already reported). */
  here: LatLng | null
  setHere: (p: LatLng | null) => void
  /** Which marker the next map click places. */
  setPickTarget: (t: 'pin' | 'here') => void
  setPicking: (picking: boolean) => void
  focusOn: (p: LatLng) => void
}
