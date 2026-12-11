import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Layers, MapPin } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import type { ReportView } from '@/api'

export function ReportRow({ report, to }: { report: ReportView; to: string }) {
  return (
    <Link to={to} className="flex gap-4 p-4 transition-colors hover:bg-sunken/70 focus-visible:relative focus-visible:z-10">
      <img src={report.photos[0]?.image_url} alt="" width={64} height={64} loading="lazy" decoding="async" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {report.category.name}
            {report.report_count > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-ink-2">
                <Layers className="size-3" aria-hidden="true" />{report.report_count} reports
              </span>
            )}
          </p>
          <StatusBadge status={report.status} />
        </div>
        <p className="mt-0.5 line-clamp-1 text-ink-2">{report.description}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-ink-3">
          <MapPin className="size-3.5" aria-hidden="true" />
          {report.area?.area_name ?? 'Outside service area'} · {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
        </p>
      </div>
    </Link>
  )
}
