import { formatDistanceToNowStrict } from 'date-fns'
import { ChevronRight } from 'lucide-react'
import type { ReportView } from '@/api'
import type { LatLng } from '@/components/AwarenessMap'
import { StatusBadge } from '@/components/StatusBadge'
import { formatMeters } from '@/lib/nearby'
import { metersBetween } from './useWorkerReports'

function Row({ report, here, showStatus, onOpen }: { report: ReportView; here: LatLng | null; showStatus: boolean; onOpen: () => void }) {
  const facts = [report.area?.area_name, here && formatMeters(metersBetween(here, report)), `${formatDistanceToNowStrict(new Date(report.created_at))} ago`]
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-[background-color,scale] duration-150 ease-out-expo active:scale-[0.98] active:bg-sunken [@media(hover:hover)]:hover:bg-sunken/70">
        <img src={report.photos[0]?.image_url} alt="" width={48} height={48} loading="lazy" decoding="async" className="size-12 shrink-0 rounded-md bg-sunken object-cover" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{report.category.name}</span>
            {showStatus && <StatusBadge status={report.status} className="px-2 py-0.5" />}
          </span>
          <span className="mt-0.5 block text-sm text-ink-2">{facts.filter(Boolean).join(' · ')}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
    </li>
  )
}

/** The worker's own jobs first, then everything nearby they can accept. */
export function JobList({ jobs, open, here, hasArea, onOpen }: { jobs: ReportView[]; open: ReportView[]; here: LatLng | null; hasArea: boolean; onOpen: (r: ReportView) => void }) {
  const groups = [
    { title: 'My jobs', rows: jobs, empty: 'No jobs yet. Accept one below or tap a pin on the map.', mine: true },
    { title: 'Nearby, ready to accept', rows: open, empty: hasArea ? 'Nothing waiting near your area.' : 'You have no assigned area yet. Ask your LGU admin to set one.', mine: false },
  ]
  return (
    <div className="space-y-4 px-2 pb-4">
      {groups.map((g) => (
        <section key={g.title}>
          <h3 className="px-2 pb-1 font-sans text-sm font-semibold tracking-normal text-ink-2">{g.title} <span className="tnum font-normal text-ink-3">({g.rows.length})</span></h3>
          {g.rows.length === 0
            ? <p className="px-2 py-2 text-sm text-ink-2">{g.empty}</p>
            : <ul className="scroll-reveal">{g.rows.map((r) => <Row key={r.report_id} report={r} here={here} showStatus={g.mine} onOpen={() => onOpen(r)} />)}</ul>}
        </section>
      ))}
    </div>
  )
}
