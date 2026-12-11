import type { ReportPhoto, SeverityTier } from '@/types'

/** A new report within this distance of an open report of the same category joins its thread. */
export const MERGE_RADIUS_M = 50

/** Severity tier for a thread of `count` citizen reports (kept in step with cluster_tier() in schema.sql). */
export const tierForCount = (count: number): SeverityTier => (count >= 6 ? 3 : count >= 3 ? 2 : 1)

/** Impact radius in meters for a thread of `count` reports (kept in step with cluster_radius() in schema.sql). */
export const radiusForCount = (count: number): number => Math.min(150, 25 + 25 * (count - 1))


export const maxTier = (a: SeverityTier, b: SeverityTier): SeverityTier => (a >= b ? a : b)

/** Great-circle distance in meters. */
export function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6_371_000
  const rad = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Sort photos so the original report's photos come first, then each follow-up in upload order. */
export const mainPhotosFirst = (a: ReportPhoto, b: ReportPhoto): number =>
  Number(a.entry_id !== null) - Number(b.entry_id !== null) || a.uploaded_at.localeCompare(b.uploaded_at)

/** True when this citizen filed the report, or joined it with a follow-up that was merged into it. */
export const isReporter = (r: { user_id: string | null; entries: { user_id: string }[] }, userId: string): boolean =>
  r.user_id === userId || r.entries.some((e) => e.user_id === userId)
