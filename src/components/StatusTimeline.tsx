import { format } from 'date-fns'
import { Check } from 'lucide-react'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import { nameList } from '@/lib/crew'
import type { ReportView } from '@/api'

const when = (iso?: string | null) => (iso ? format(new Date(iso), 'MMM d, h:mm a') : null)

export function StatusTimeline({ report }: { report: ReportView }) {
  const reached = STATUS_ORDER.indexOf(report.status)
  const a = report.assignment
  const crew = report.assignments
  const stamps = [when(report.created_at), when(crew[0]?.assigned_at ?? a?.assigned_at), report.status === 'in_progress' || report.status === 'resolved' ? 'Work started' : null, when(a?.resolved_at)]
  const who = [report.reporter?.full_name ?? 'A neighbor', crew.length ? `Assigned to ${nameList(crew.map((c) => c.worker.full_name))}` : 'Waiting for a worker', null, null]
  return (
    <ol className="space-y-0">
      {STATUS_ORDER.map((s, i) => {
        const done = i <= reached
        const Icon = STATUS_META[s].icon
        const last = i === STATUS_ORDER.length - 1
        return (
          <li key={s} className="relative flex gap-3 pb-6 last:pb-0">
            {!last && <span aria-hidden="true" className={cn('absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5', i < reached ? 'bg-brand-600' : 'bg-line')} />}
            <span className={cn('z-10 grid size-7 shrink-0 place-items-center rounded-full border-2', done ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-3')}>
              {done && i < reached ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : <Icon className="size-3.5" aria-hidden="true" />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn('text-sm font-semibold', !done && 'text-ink-3')}>
                {s === 'pending' ? 'Reported' : STATUS_META[s].label}
                {i === reached && <span className="sr-only"> (current)</span>}
              </p>
              {done && (stamps[i] || who[i]) && <p className="text-sm text-ink-2">{[who[i], stamps[i]].filter(Boolean).join(' · ')}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
