import { cn } from '@/lib/cn'
import { LOCKUP, MARK, WORD } from '@/components/logoPaths'

type Tone = 'dark' | 'light'

// Dark tone is for light backgrounds (green mark, ink wordmark). Light tone is for green backgrounds.
const MARK_FILL: Record<Tone, string> = { dark: 'var(--color-brand-600)', light: 'var(--color-brand-50)' }
const WORD_FILL: Record<Tone, string> = { dark: 'var(--color-ink)', light: 'var(--color-brand-50)' }

/** The S-pin mark on its own: a shout leaving a place on the map. */
export function LogoMark({ className, tone = 'dark' }: { className?: string; tone?: Tone }) {
  return (
    <svg viewBox={`0 0 ${MARK.w} ${MARK.h}`} className={cn('h-9 w-auto', className)} role="img" aria-label="SIGAW">
      <path d={MARK.d} fill={MARK_FILL[tone]} fillRule="evenodd" />
      <circle cx={MARK.dot.cx} cy={MARK.dot.cy} r={MARK.dot.r} fill="var(--color-signal)" />
    </svg>
  )
}

/** Mark plus wordmark. Size it with a height class; the width follows. */
export function Logo({ className, tone = 'dark' }: { className?: string; tone?: Tone }) {
  return (
    <svg viewBox={`0 0 ${LOCKUP.w} ${LOCKUP.h}`} className={cn('h-9 w-auto', className)} role="img" aria-label="SIGAW">
      <path d={MARK.d} fill={MARK_FILL[tone]} fillRule="evenodd" />
      <circle cx={MARK.dot.cx} cy={MARK.dot.cy} r={MARK.dot.r} fill="var(--color-signal)" />
      <g transform={`translate(${LOCKUP.wordX} ${LOCKUP.wordY}) scale(${LOCKUP.wordScale})`}>
        <path d={WORD.d} fill={WORD_FILL[tone]} fillRule="evenodd" />
      </g>
    </svg>
  )
}
