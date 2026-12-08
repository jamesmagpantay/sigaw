import { CATEGORY_BY_ID } from '@/data/categories'

/** Neutral illustrated stand-in until real photos are sourced. Returns an SVG data URI. */
export function placeholderPhoto(categoryId: string | null, variant = 0, kind: 'report' | 'proof' = 'report'): string {
  const c = categoryId ? CATEGORY_BY_ID.get(categoryId) : undefined
  const base = kind === 'proof' ? '#2f7d55' : (c?.color ?? '#66736e')
  const label = (kind === 'proof' ? 'After: ' : '') + (c?.name ?? 'Sample photo')
  const shift = (variant * 37) % 120
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
<rect width="640" height="420" fill="${base}"/>
<g fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2">
${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M-20 ${90 + i * 55 + shift / 4}C160 ${40 + i * 55} 300 ${160 + i * 40} 660 ${70 + i * 55}"/>`).join('')}
</g>
<rect y="340" width="640" height="80" fill="#000" fill-opacity=".28"/>
<text x="24" y="388" font-family="Public Sans, Arial, sans-serif" font-size="26" font-weight="600" fill="#fff">${label}</text>
</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
