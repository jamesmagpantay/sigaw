import type { HazardDomain, Report, SeverityTier } from '@/types'

/** What the AI triage returns for a report (the same shape the Edge Function validates and stores). */
export interface AiTriageResult {
  is_consistent: boolean
  hazard_domain: HazardDomain
  severity_tier: SeverityTier
  /** 25 to 150 meters. */
  impact_radius_meters: number
  ai_summary: string
}

export const MIN_RADIUS_M = 25
export const MAX_RADIUS_M = 150

type TriageFields = Pick<Report, 'hazard_domain' | 'ai_tier' | 'ai_radius_m' | 'ai_is_consistent' | 'severity_tier' | 'impact_radius_m'>

/** The tier that counts is the higher of the AI's and the duplicate-thread tier. */
export const effectiveTier = (r: Pick<Report, 'ai_tier' | 'severity_tier'>): SeverityTier => Math.max(r.ai_tier ?? 1, r.severity_tier) as SeverityTier
export const effectiveRadius = (r: Pick<Report, 'ai_radius_m' | 'impact_radius_m'>): number => Math.min(MAX_RADIUS_M, Math.max(r.impact_radius_m, r.ai_radius_m ?? 0))
/** The AI could not match the photo to the described hazard, so a person should look at it first. */
export const needsReview = (r: Pick<Report, 'ai_is_consistent'>): boolean => r.ai_is_consistent === false

/** Impact-zone palette: YlGnBu steps by tier (land is green, water is blue). */
const LAND = ['#e0f3db', '#a8ddb5', '#2ca25f'] as const
const WATER = ['#bae4bc', '#4eb3d3', '#0868ac'] as const
export const CRITICAL_COLOR = '#e05a47'
export const REVIEW_FILL = '#f6e05e'
export const REVIEW_OUTLINE = '#d69e2e'

export const ZONE_LEGEND: { label: string; color: string }[] = [
  { label: 'Land, tier 1 to 3', color: LAND[1] },
  { label: 'Water, tier 1 to 3', color: WATER[1] },
  { label: 'Critical', color: CRITICAL_COLOR },
  { label: 'Needs review', color: REVIEW_FILL },
]

export function zoneStyle(r: TriageFields): { fill: string; outline: string } {
  if (needsReview(r)) return { fill: REVIEW_FILL, outline: REVIEW_OUTLINE }
  const i = effectiveTier(r) - 1
  if (r.hazard_domain === 'critical') return { fill: CRITICAL_COLOR, outline: '#a23b2a' }
  if (r.hazard_domain === 'water') return { fill: WATER[i], outline: WATER[2] }
  return { fill: LAND[i], outline: LAND[2] }
}

const DOMAIN_BY_SLUG: Record<string, HazardDomain> = {
  drainage: 'water', flooding: 'water', manhole: 'critical', poles: 'critical', burning: 'critical',
}
const BASE_TIER_BY_SLUG: Record<string, SeverityTier> = {
  flooding: 2, tree: 2, manhole: 3, poles: 3, burning: 2, drainage: 1, road: 1, dumping: 1, grass: 1, streetlight: 1,
}
const URGENT = /urgent|sparking|spark|delikado|danger|children|bata|deep|malalim|fire|apoy|blocked|harang/i

/**
 * Rule-based stand-in for the AI model, used by the offline demo and as the Edge Function's last resort.
 * It never looks at the photo, so it is labelled as a demo wherever it is shown.
 */
export function fallbackTriage(categorySlug: string, description: string): AiTriageResult {
  const blocksRoad = categorySlug === 'tree' && /block|harang|nakaharang|road|daan|kalsada|kalye/i.test(description)
  const domain = blocksRoad ? 'critical' : (DOMAIN_BY_SLUG[categorySlug] ?? 'land')
  const tooShort = description.trim().length < 12
  const tier = Math.min(3, (BASE_TIER_BY_SLUG[categorySlug] ?? 1) + (URGENT.test(description) || blocksRoad ? 1 : 0)) as SeverityTier
  const radius = 25 + (tier - 1) * 30
  const label = domain === 'water' ? 'water-related' : domain === 'critical' ? 'safety-critical' : 'land-based'
  return {
    is_consistent: !tooShort,
    hazard_domain: domain,
    severity_tier: tier,
    impact_radius_meters: radius,
    ai_summary: tooShort
      ? 'The description is too short to confirm the hazard. A person should check this report.'
      : `Looks like a ${label} hazard. Estimated severity tier ${tier} of 3 with about ${radius} m affected.`,
  }
}

/** Shown wherever an AI result came from the offline rule-based stand-in rather than a model. */
export const DEMO_TRIAGE = 'Demo triage (rule-based, no AI model)'
