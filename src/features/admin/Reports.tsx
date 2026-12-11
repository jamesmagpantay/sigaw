import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { formatDistanceToNowStrict } from 'date-fns'
import { CheckCircle2, Search, X } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { Drawer } from '@/components/Drawer'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { fieldClass } from '@/components/ui'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'
import type { ReportStatus } from '@/types'
import { AssignPanel } from '@/features/admin/AssignPanel'

export default function AdminReports() {
  const { data, error, reload } = useQuery(() => api.listReports())
  const areas = useQuery(() => api.listAreas())
  const cats = useQuery(() => api.listCategories())
  const [status, setStatus] = useState<ReportStatus | 'all'>('all')
  const [area, setArea] = useState('')
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [sp, setSp] = useSearchParams()
  const workerId = sp.get('worker')
  const [openId, setOpenId] = useState<string | null>(sp.get('report'))
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 4500); return () => clearTimeout(t) }, [notice])

  const rows = useMemo(() => (data ?? []).filter((r) =>
    (status === 'all' || r.status === status) && (!workerId || r.assignments.some((a) => a.worker_id === workerId)) && (!area || r.area_id === area) && (!cat || r.category_id === cat)
    && (!q || `${r.description} ${r.category.name} ${r.reporter?.full_name ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [data, status, area, cat, q, workerId])
  const open = data?.find((r) => r.report_id === openId)
  const count = (s: ReportStatus) => data?.filter((r) => r.status === s).length

  return (
    <>
      <PageHeader title="Reports" description="Every report routed to your LGU. Open one to assign workers, add more, or replace one." />
      <div aria-live="polite" className="min-h-0">
        {notice && <p className="mb-4 flex items-center gap-2 rounded-md bg-st-resolved-bg px-4 py-2.5 text-sm font-medium text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />{notice}</p>}
      </div>

      <div role="tablist" aria-label="Filter by status" className="mb-3 flex flex-wrap gap-2">
        {(['all', ...STATUS_ORDER] as const).map((s) => (
          <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)}
            className={cn('rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', status === s ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
            {s === 'all' ? 'All' : STATUS_META[s].label}<span className="tnum ml-1.5 opacity-75">{s === 'all' ? data?.length ?? '' : count(s) ?? ''}</span>
          </button>
        ))}
      </div>
      {workerId && (
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-100 py-1 pl-3 pr-1.5 text-sm font-medium text-brand-800">
          Worker: {data?.flatMap((r) => r.assignments).find((a) => a.worker_id === workerId)?.worker.full_name ?? 'selected worker'}
          <button onClick={() => setSp({}, { replace: true })} aria-label="Clear worker filter" className="grid size-6 place-items-center rounded-full hover:bg-brand-50"><X className="size-4" aria-hidden="true" /></button>
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input autoComplete="off" type="search" aria-label="Search reports" placeholder="Search description or reporter…" value={q} onChange={(e) => setQ(e.target.value)} className={cn(fieldClass, 'h-10 pl-9')} />
        </div>
        <select aria-label="Zone" value={area} onChange={(e) => setArea(e.target.value)} className={cn(fieldClass, 'h-10 w-auto pr-8')}>
          <option value="">All zones</option>{areas.data?.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
        </select>
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className={cn(fieldClass, 'h-10 w-auto pr-8')}>
          <option value="">All categories</option>{cats.data?.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
        </select>
      </div>

      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <Skeleton className="h-96" />
        : rows.length === 0 ? <EmptyState title="No reports match" body="Clear a filter or search for something else." />
        : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="stack-table w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2">
                <tr>{['Report', 'Zone', 'Status', 'Worker', 'Age', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-2.5">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.report_id} onClick={() => setOpenId(r.report_id)} className="cursor-pointer transition-colors hover:bg-sunken/60">
                    <td data-primary className="max-w-md px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img src={r.photos[0]?.image_url} alt="" width={44} height={44} loading="lazy" decoding="async" className="size-11 shrink-0 rounded-md bg-sunken object-cover" />
                        <div className="min-w-0">
                          <p className="font-semibold">{r.category.name}</p>
                          <p className="line-clamp-1 text-ink-2">{r.description}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Zone" className="px-4 py-3 text-ink-2">{r.area?.area_name ?? 'None'}</td>
                    <td data-label="Status" className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td data-label="Worker" className="px-4 py-3 text-ink-2">{r.assignments.length ? <>{r.assignments[0].worker.full_name}{r.assignments.length > 1 && <span className="ml-1.5 rounded-full bg-sunken px-1.5 py-0.5 text-xs font-medium text-ink-2">+{r.assignments.length - 1}</span>}</> : <span className="text-ink-3">Unassigned</span>}</td>
                    <td data-label="Age" className="tnum px-4 py-3 text-ink-2">{formatDistanceToNowStrict(new Date(r.created_at))}</td>
                    <td data-action className="px-4 py-3 text-right">
                      <button onClick={(e) => { e.stopPropagation(); setOpenId(r.report_id) }}
                        className="rounded-md px-3 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50">
                        {r.status === 'pending' ? 'Assign' : 'View'}<span className="sr-only"> {r.category.name} report</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      <Drawer open={!!open} onClose={() => { setOpenId(null); if (sp.has('report')) setSp({}, { replace: true }) }} title="Report details">
        {open && <AssignPanel key={open.report_id} report={open}
          onAssigned={(message) => { setOpenId(null); setNotice(message) }}
          onDeleted={() => { setOpenId(null); setNotice('Report deleted.') }} />}
      </Drawer>
    </>
  )
}
