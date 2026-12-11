import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

const base = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-[background-color,border-color,color,scale] duration-150 ease-out-expo active:scale-[0.97] disabled:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50'
const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  signal: 'bg-signal text-ink ring-1 ring-inset ring-brand-800/25 hover:bg-signal-hover',
  quiet: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink-2 hover:bg-sunken',
}
type Variant = keyof typeof variants

export function Button({ variant = 'primary', loading, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button className={cn(base, variants[variant], className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'primary', className, ...rest }: LinkProps & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...rest} />
}

export const fieldClass =
  'w-full rounded-md border border-line-strong bg-surface px-3 text-base outline-none transition-colors placeholder:text-ink-3 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20'
