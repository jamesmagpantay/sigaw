import type { Assignment, ReportStatus } from '@/types'

/** Everyone working a report: assignments that were not replaced, in the order they were added. */
export const activeCrew = <T extends Assignment>(rows: T[]): T[] =>
  rows.filter((a) => !a.replaced_at).sort((a, b) => a.assigned_at.localeCompare(b.assigned_at) || a.assignment_id.localeCompare(b.assignment_id))

/**
 * The one assignment a screen shows when it has room for one. A worker on the job sees their own. Anyone else sees the
 * person still working, or, once the report is resolved, whoever finished last.
 */
export function leadOf<T extends Assignment>(crew: T[], me: string | undefined, status: ReportStatus): T | null {
  if (!crew.length) return null
  const mine = crew.find((a) => a.worker_id === me)
  if (mine) return mine
  if (status === 'resolved') return [...crew].sort((a, b) => (b.resolved_at ?? '').localeCompare(a.resolved_at ?? ''))[0]
  return crew.find((a) => !a.resolved_at) ?? crew[0]
}

/** "Ana", "Ana and Ben", "Ana, Ben and Cruz". */
export function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
