/** Hazard type for the impact map, taken from the category (no AI involved), and the palette for each type. */
export type HazardDomain = 'land' | 'water' | 'critical'

export function domainFor(categoryName: string): HazardDomain {
  const n = categoryName.toLowerCase()
  if (/drain|flood/.test(n)) return 'water'
  if (/\btree\b|manhole|\bpoles?\b|\bwires?\b|burning|\bfire\b/.test(n)) return 'critical'
  return 'land'
}

/** Heat ramps from faint to dense: green for land, blue for water, red for critical hazards. */
export const RAMPS: Record<HazardDomain, [number, string][]> = {
  land: [[0, 'rgba(224,243,219,0)'], [0.1, 'rgba(224,243,219,0.35)'], [0.35, 'rgba(168,221,181,0.6)'], [0.7, 'rgba(86,190,130,0.74)'], [1, 'rgba(44,162,95,0.86)']],
  water: [[0, 'rgba(186,228,188,0)'], [0.1, 'rgba(186,228,188,0.32)'], [0.35, 'rgba(78,179,211,0.6)'], [0.7, 'rgba(30,130,190,0.76)'], [1, 'rgba(8,104,172,0.88)']],
  critical: [[0, 'rgba(250,190,178,0)'], [0.1, 'rgba(250,190,178,0.35)'], [0.35, 'rgba(236,130,112,0.62)'], [0.7, 'rgba(224,90,71,0.78)'], [1, 'rgba(176,52,38,0.88)']],
}

export const ZONE_LEGEND: { label: string; color: string }[] = [
  { label: 'Land', color: '#a8ddb5' },
  { label: 'Water', color: '#4eb3d3' },
  { label: 'Critical', color: '#e05a47' },
]
