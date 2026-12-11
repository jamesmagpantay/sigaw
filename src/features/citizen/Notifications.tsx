import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Bell, ClipboardCheck, Megaphone } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { cn } from '@/lib/cn'

export default function Notifications({ base = '/citizen' }: { base?: string }) {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useQuery(() => api.listNotifications(user.user_id), [user.user_id])
  const worker = user.role === 'worker'
  const unread = data?.filter((n) => !n.is_read).length ?? 0

  return (
    <>
      <PageHeader title="Notifications" description={worker ? 'Jobs assigned to you and alerts for your area.' : 'Status changes on your reports and alerts for your area.'}
        actions={unread > 0 ? <Button variant="quiet" onClick={() => api.markNotificationsRead(user.user_id)}>Mark all as read</Button> : undefined} />
      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <ListSkeleton />
        : data.length === 0 ? <EmptyState title="Nothing yet" body={worker ? 'You will be notified when the LGU assigns you a job and when your area has an alert.' : 'You will be notified when a worker is assigned, when your report is resolved, and when your area has an alert.'} />
        : <ul className="scroll-reveal divide-y divide-line overflow-clip rounded-lg border border-line bg-surface">
            {data.map((n) => {
              const Icon = n.alert_id ? Megaphone : n.report_id ? ClipboardCheck : Bell
              const body = (
                <div className={cn('flex gap-3 p-4', !n.is_read && 'bg-brand-50/60')}>
                  <Icon className="mt-0.5 size-5 shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className={cn(!n.is_read && 'font-semibold')}>{n.message}{!n.is_read && <span className="sr-only"> (unread)</span>}</p>
                    <p className="mt-0.5 text-xs text-ink-3">{formatDistanceToNow(new Date(n.sent_at), { addSuffix: true })}</p>
                  </div>
                  {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-signal" aria-hidden="true" />}
                </div>
              )
              return <li key={n.notif_id}>{n.report_id ? <Link to={`${base}/reports/${n.report_id}`} className="block transition-colors hover:bg-sunken/70">{body}</Link> : body}</li>
            })}
          </ul>}
    </>
  )
}
