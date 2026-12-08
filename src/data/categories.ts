import type { HazardCategory } from '@/types'

const id = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`

export const CATEGORIES: (HazardCategory & { slug: string; color: string })[] = [
  { category_id: id(1), slug: 'drainage', name: 'Clogged drainage', description: 'Blocked canals, drains or gutters that flood the street.', color: '#2f6f9f' },
  { category_id: id(2), slug: 'grass', name: 'Overgrown grass', description: 'Tall weeds or grass on lots, sidewalks or road shoulders.', color: '#5c8a2e' },
  { category_id: id(3), slug: 'dumping', name: 'Illegal dumping', description: 'Garbage piles and dumped waste in public spaces.', color: '#8a6a3d' },
  { category_id: id(4), slug: 'flooding', name: 'Flooding', description: 'Standing or rising floodwater blocking roads or homes.', color: '#1d4f9c' },
  { category_id: id(5), slug: 'tree', name: 'Fallen or leaning tree', description: 'Trees or large branches that block roads or threaten homes.', color: '#3f7a4f' },
  { category_id: id(6), slug: 'streetlight', name: 'Broken streetlight', description: 'Unlit or damaged lamp posts that leave streets dark.', color: '#b7791f' },
  { category_id: id(7), slug: 'manhole', name: 'Open manhole', description: 'Missing or broken manhole covers.', color: '#a23b2a' },
  { category_id: id(8), slug: 'burning', name: 'Burning refuse', description: 'Open burning of trash that creates smoke or fire risk.', color: '#c2410c' },
  { category_id: id(9), slug: 'road', name: 'Road damage', description: 'Potholes, cracked pavement or sunken road sections.', color: '#6b5b4b' },
  { category_id: id(10), slug: 'poles', name: 'Downed poles and wires', description: 'Leaning or fallen utility poles and low-hanging cables.', color: '#7a4a8c' },
]
export const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.category_id, c]))

const FALLBACK = ['#2f6f9f', '#5c8a2e', '#8a6a3d', '#7a4a8c', '#b7791f', '#3f7a4f', '#a23b2a', '#6b5b4b']
/** Seeded categories keep their color; admin-created ones get a stable color from their id. */
export function categoryColor(id: string): string {
  const known = CATEGORY_BY_ID.get(id)
  if (known) return known.color
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return FALLBACK[h % FALLBACK.length]
}
