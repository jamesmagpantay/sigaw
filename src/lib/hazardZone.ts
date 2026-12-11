import { CATEGORY_BY_ID } from '@/data/categories'

/** How an impact area behaves on the map: ground hazards stay a patch, water and critical ones follow streets. */
export type HazardDomain = 'land' | 'water' | 'critical'

export function domainFor(categoryName: string): HazardDomain {
  const n = categoryName.toLowerCase()
  if (/drain|flood/.test(n)) return 'water'
  if (/\btree\b|manhole|\bpoles?\b|\bwires?\b|burning|\bfire\b/.test(n)) return 'critical'
  return 'land'
}

/** One solid color and one small line graphic per hazard type. Pins and impact areas share both. */
export interface HazardLook { slug: string; label: string; color: string }

export const HAZARD_LOOKS: HazardLook[] = [
  { slug: 'drainage', label: 'Drainage', color: '#0891b2' },
  { slug: 'flooding', label: 'Flooding', color: '#2563eb' },
  { slug: 'grass', label: 'Grass', color: '#16a34a' },
  { slug: 'dumping', label: 'Dumping', color: '#b45309' },
  { slug: 'tree', label: 'Tree', color: '#65a30d' },
  { slug: 'streetlight', label: 'Streetlight', color: '#ca8a04' },
  { slug: 'manhole', label: 'Manhole', color: '#dc2626' },
  { slug: 'burning', label: 'Burning', color: '#ea580c' },
  { slug: 'road', label: 'Road', color: '#475569' },
  { slug: 'poles', label: 'Poles', color: '#9333ea' },
]
const GENERIC: HazardLook = { slug: 'generic', label: 'Other', color: '#0f766e' }
export const ALL_LOOKS: HazardLook[] = [...HAZARD_LOOKS, GENERIC]

/** Look for a category. Categories an admin adds later get the generic dotted look. */
export function hazardLook(categoryId: string): HazardLook {
  const slug = CATEGORY_BY_ID.get(categoryId)?.slug
  return HAZARD_LOOKS.find((l) => l.slug === slug) ?? GENERIC
}

/** A lighter tint of a #rrggbb color (k from 0 to 1), used for the lit side of a pin. */
export function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`
}

/** A darker shade of a #rrggbb color (k from 0 to 1), used for the lip under each pin. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.round(v * (1 - k)).toString(16).padStart(2, '0')
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`
}
