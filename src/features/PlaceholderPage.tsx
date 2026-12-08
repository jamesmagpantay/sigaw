import { useLocation } from 'react-router-dom'
import { Hammer } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { NAV } from '@/lib/nav'
import { useSession } from '@/store/session'

// Phase 1 stand-in for screens that land in later phases. Removed as each screen ships.
export default function PlaceholderPage() {
  const { pathname } = useLocation()
  const role = useSession((s) => s.user?.role)
  const title = (role && NAV[role].find((n) => n.to === pathname)?.label) ?? 'This screen'
  return (
    <>
      <PageHeader title={title} />
      <div className="flex max-w-xl items-start gap-3 rounded-lg border border-dashed border-line-strong bg-surface p-5">
        <Hammer className="mt-0.5 size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-ink-2">Not built yet. Phase 1 covers sign-in, the shell and routing; this screen arrives in a later phase.</p>
      </div>
    </>
  )
}
