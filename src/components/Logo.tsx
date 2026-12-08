import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M16 6.5a6.2 6.2 0 0 0-6.2 6.2c0 4.6 6.2 12.3 6.2 12.3s6.2-7.7 6.2-12.3A6.2 6.2 0 0 0 16 6.5Z" fill="var(--color-ground)" />
      <circle cx="16" cy="12.7" r="2.4" fill="var(--color-brand-600)" />
    </svg>
  )
}

export function Logo({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={tone === 'dark' ? 'text-brand-600' : 'text-brand-50 [&_path]:fill-brand-700 [&_circle]:fill-signal'} />
      <span translate="no" className={cn('font-display text-xl font-bold tracking-tight', tone === 'light' && 'text-brand-50')}>
        SIGAW
      </span>
    </span>
  )
}
