import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { FilePlus2, Megaphone, TriangleAlert, Info } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { ReportRow } from '@/components/ReportRow'
import { ButtonLink } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { cn } from '@/lib/cn'
import type { AlertType } from '@/types'

const ALERT_STYLE: Record<AlertType, { label: string; icon: typeof Info; cls: string }> = {
  disaster: { label: 'Disaster alert', icon: TriangleAlert, cls: 'bg-danger-bg text-danger' },
  hazard: { label: 'Hazard alert', icon: TriangleAlert, cls: 'bg-signal-50 text-signal-ink' },
  advisory: { label: 'Advisory', icon: Info, cls: 'bg-st-assigned-bg text-st-assigned' },
  announcement: { label: 'Announcement', icon: Megaphone, cls: 'bg-brand-50 text-brand-700' },
}

export default function CitizenDashboard() {
  const user = useSession((s) => s.user)!
  const reports = useQuery(() => api.listReports({ user_id: user.user_id }), [user.user_id])
  const alerts = useQuery(() => api.listAlerts(user.area_id), [user.area_id])
  const areas = useQuery(() => api.listAreas())
  const area = areas.data?.find((a) => a.area_id === user.area_id)
  const open = reports.data?.filter((r) => r.status !== 'resolved').length ?? 0
  const done = reports.data?.filter((r) => r.status === 'resolved').length ?? 0

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] md:text-[2rem]">Hello, {user.full_name.split(' ')[0]}</h1>
          <p className="mt-1.5 text-ink-2">
            {reports.data
              ? <>You have <strong className="tnum text-ink">{open}</strong> open and <strong className="tnum text-ink">{done}</strong> resolved reports{area && <> in {area.area_name}</>}.</>
              : 'Loading your reports'}
          </p>
        </div>
        <ButtonLink to="/citizen/report/new" variant="signal" className="h-11 px-5"><FilePlus2 className="size-4" aria-hidden="true" />Report a hazard</ButtonLink>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="mine">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="mine" className="text-lg">Your recent reports</h2>
            <Link to="/citizen/reports" className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline">View all</Link>
          </div>
          {reports.error ? <ErrorState message={reports.error} onRetry={reports.reload} />
            : !reports.data ? <ListSkeleton />
            : reports.data.length === 0 ? <EmptyState title="No reports yet" body="See a clogged drain or an overgrown lot? A photo and a pin is all it takes." action={<ButtonLink to="/citizen/report/new">Report a hazard</ButtonLink>} />
            : <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                {reports.data.slice(0, 5).map((r) => <ReportRow key={r.report_id} report={r} to={`/citizen/reports/${r.report_id}`} />)}
              </div>}
        </section>

        <section aria-labelledby="alerts">
          <h2 id="alerts" className="mb-3 text-lg">Alerts{area && <span className="font-body text-sm font-normal text-ink-3"> for {area.area_name}</span>}</h2>
          {alerts.error ? <ErrorState message={alerts.error} onRetry={alerts.reload} />
            : !alerts.data ? <ListSkeleton rows={2} />
            : alerts.data.length === 0 ? <EmptyState title="All quiet" body="No alerts for your area right now." />
            : <ul className="space-y-3">
                {alerts.data.slice(0, 4).map((a) => {
                  const s = ALERT_STYLE[a.alert_type]
                  return (
                    <li key={a.alert_id} className="rounded-lg border border-line bg-surface p-4">
                      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', s.cls)}>
                        <s.icon className="size-3.5" aria-hidden="true" />{s.label}
                      </span>
                      <p className="mt-2 text-sm">{a.message}</p>
                      <p className="mt-1.5 text-xs text-ink-3">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</p>
                    </li>
                  )
                })}
              </ul>}
        </section>
      </div>
    </>
  )
}
