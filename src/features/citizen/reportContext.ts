import type { LatLng } from '@/components/AwarenessMap'

export type { LatLng }

/** Shared between the citizen map home and the report form. The pin is the map's center. */
export interface ReportMapContext {
  pin: LatLng | null
  setPicking: (picking: boolean) => void
  /** The hazard picked so far (null for none). The map shows its area at the pin in that hazard's color. */
  setDraft: (draft: { name: string; color: string } | null) => void
  focusOn: (p: LatLng, zoom?: number) => void
}
