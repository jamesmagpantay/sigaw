import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.9rem,3.4vw,2.75rem)] font-bold leading-[1.04] tracking-[-0.025em]">{title}</h1>
        {description && <p className="mt-2 max-w-[60ch] text-lg text-ink-2">{description}</p>}
      </div>
      {actions}
    </header>
  )
}
