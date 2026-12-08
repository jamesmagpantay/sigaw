import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] md:text-[2rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-prose text-ink-2">{description}</p>}
      </div>
      {actions}
    </header>
  )
}
