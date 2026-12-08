import { STATUS_META } from '@/lib/status'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  const { label, icon: Icon, fg, bg } = STATUS_META[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', fg, bg, className)}>
      <Icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
      {label}
    </span>
  )
}
