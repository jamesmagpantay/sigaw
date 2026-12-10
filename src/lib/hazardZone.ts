/** Hazard type for the impact map, taken from the category, and the fill color for each type and severity tier. */
export type HazardDomain = 'land' | 'water' | 'critical'

export function domainFor(categoryName: string): HazardDomain {
  const n = categoryName.toLowerCase()
  if (/drain|flood/.test(n)) return 'water'
  if (/\btree\b|manhole|\bpoles?\b|\bwires?\b|burning|\bfire\b/.test(n)) return 'critical'
  return 'land'
}

/** Fill colors, lightest (tier 1) to deepest (tier 3): green for land, blue for water, red for critical hazards. */
export const TIER_COLORS: Record<HazardDomain, [string, string, string]> = {
  land: ['#74c69d', '#40b36f', '#1f9d55'],
  water: ['#4cc9f0', '#2392e0', '#1565c0'],
  critical: ['#ff7a66', '#f2452d', '#c81d25'],
}

/** The color of a report's impact area, also used for its pin so the two read as one. */
export const impactColor = (categoryName: string, tier: 1 | 2 | 3): string => TIER_COLORS[domainFor(categoryName)][tier - 1]

export const ZONE_LEGEND: { label: string; color: string }[] = [
  { label: 'Land', color: TIER_COLORS.land[1] },
  { label: 'Water', color: TIER_COLORS.water[1] },
  { label: 'Critical', color: TIER_COLORS.critical[1] },
]
