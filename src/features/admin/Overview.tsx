import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addWeeks, differenceInHours, formatDistanceToNowStrict, format, startOfWeek, subDays } from 'date-fns'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { ChartCard, ChartTooltip, CHART, Legend } from '@/components/ChartCard'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'

const AXIS = { fontSize: 12, fill: CHART.axis }

export default function AdminOverview() {
  const reports = useQuery(() => api.listReports())
  const workers = useQuery(() => api.listWorkers())
  const [now] = useState(() => new Date())

  const m = useMemo(() => {
    const rs = reports.data ?? []
    const resolved = rs.filter((r) => r.status === 'resolved' && r.assignment?.resolved_at)
    const weekAgo = subDays(now, 7)
    const hours = resolved.map((r) => differenceInHours(new Date(r.assignment!.resolved_at!), new Date(r.created_at)))
    const w0 = startOfWeek(now, { weekStartsOn: 1 })
    const weeks = Array.from({ length: 5 }, (_, i) => addWeeks(w0, i - 4)).map((start) => {
      const end = addWeeks(start, 1)
      const inWk = (iso: string) => new Date(iso) >= start && new Date(iso) < end
      return {
        week: format(start, 'MMM d'),
        Reported: rs.filter((r) => inWk(r.created_at)).length,
        Resolved: resolved.filter((r) => inWk(r.assignment!.resolved_at!)).length,
      }
    })
    const byCat = Object.entries(rs.reduce<Record<string, number>>((a, r) => ((a[r.category.name] = (a[r.category.name] ?? 0) + 1), a), {}))
      .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
    const byStatus = STATUS_ORDER.map((s) => ({ s, n: rs.filter((r) => r.status === s).length }))
    return {
      open: rs.filter((r) => r.status !== 'resolved').length,
      pending: rs.filter((r) => r.status === 'pending'),
      doneWeek: resolved.filter((r) => new Date(r.assignment!.resolved_at!) >= weekAgo).length,
      avgHours: hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null,
      total: rs.length, weeks, byCat, byStatus,
    }
  }, [reports.data, now])

  if (reports.error) return <><PageHeader title="Overview" /><ErrorState message={reports.error} onRetry={reports.reload} /></>
  if (!reports.data) return <><PageHeader title="Overview" /><Skeleton className="h-24" /><div className="mt-6 grid gap-4 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div></>

  const stale = [...m.pending].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const loadData = (workers.data ?? []).map((w) => ({ name: w.full_name, Open: w.open })).sort((a, b) => b.Open - a.Open)
  const avg = m.avgHours === null ? 'No data' : m.avgHours >= 48 ? `${(m.avgHours / 24).toFixed(1)} days` : `${m.avgHours} hours`

  return (
    <>
      <PageHeader title="Overview" description="City of Manila · Sta. Mesa demo zones. Live from the reports table." />

      <dl className="mb-8 grid grid-cols-2 divide-x divide-white/15 rounded-lg bg-brand-800 text-brand-50 lg:grid-cols-4">
        {[
          ['Open reports', m.open, 'not yet resolved'],
          ['Waiting for a worker', m.pending.length, 'pending, unassigned'],
          ['Resolved, last 7 days', m.doneWeek, 'with proof photo'],
          ['Average time to resolve', avg, 'from report to proof'],
        ].map(([label, value, note], i) => (
          <div key={label as string} className={`px-5 py-4 ${i > 1 ? 'max-lg:border-t max-lg:border-white/15' : ''}`}>
            <dt className="text-sm text-brand-100">{label}</dt>
            <dd className="tnum mt-2 font-display text-[2.5rem] font-bold leading-none tracking-[-0.02em] text-white">{value}</dd>
            <dd className="mt-2 text-xs text-brand-100/80">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ChartCard title="Reports per week" description="Reported against resolved, last five weeks"
          legend={<Legend items={[{ label: 'Reported', color: CHART.reported }, { label: 'Resolved', color: CHART.resolved }]} />}
          table={{ head: ['Week of', 'Reported', 'Resolved'], rows: m.weeks.map((w) => [w.week, w.Reported, w.Resolved]) }}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={m.weeks} barGap={2} barSize={16} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={{ stroke: CHART.grid }} />
                <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(22 35 31 / 0.05)' }} />
                <Bar dataKey="Reported" isAnimationActive={false} fill={CHART.reported} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Resolved" isAnimationActive={false} fill={CHART.resolved} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <section className="rounded-lg border border-line bg-surface p-5" aria-labelledby="attn">
          <h2 id="attn" className="text-lg">Needs a worker</h2>
          <p className="mt-0.5 mb-3 text-sm text-ink-2">Oldest pending reports first.</p>
          {stale.length === 0 ? <EmptyState title="Nothing waiting" body="Every report has a worker." /> : (
            <ul className="-mx-2 divide-y divide-line">
              {stale.slice(0, 5).map((r) => (
                <li key={r.report_id}>
                  <Link to={`/admin/reports?report=${r.report_id}`} className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-sunken">
                    <img src={r.photos[0]?.image_url} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-10 shrink-0 rounded-md bg-sunken object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.category.name}</span>
                      <span className="block truncate text-xs text-ink-2">{r.area?.area_name} · {formatDistanceToNowStrict(new Date(r.created_at))} ago</span>
                    </span>
                    <span className="rounded-md bg-signal px-3 py-1 text-sm font-bold text-ink ring-1 ring-inset ring-brand-800/25">Assign</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {stale.length > 5 && <Link to="/admin/reports" className="touch-link mt-3 text-sm font-medium text-brand-700 underline-offset-2 hover:underline">All {stale.length} pending reports</Link>}
        </section>

        <ChartCard title="Reports by category" description={`All ${m.total} reports`}
          table={{ head: ['Category', 'Reports'], rows: m.byCat.map((c) => [c.name, c.count]) }}>
          <div style={{ height: m.byCat.length * 34 + 16 }}>
            <ResponsiveContainer>
              <BarChart data={m.byCat} layout="vertical" barSize={14} margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={132} tick={{ ...AXIS, fill: '#16231f' }} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(22 35 31 / 0.05)' }} />
                <Bar dataKey="count" name="Reports" isAnimationActive={false} fill={CHART.single} radius={[0, 4, 4, 0]}>
                  <LabelList dataKey="count" position="right" style={{ fontSize: 12, fill: '#46544f' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="space-y-6">
          <ChartCard title="Where reports stand" description="Share of all reports by status"
            table={{ head: ['Status', 'Reports'], rows: m.byStatus.map((x) => [STATUS_META[x.s].label, x.n]) }}>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={m.byStatus.map((x) => `${STATUS_META[x.s].label} ${x.n}`).join(', ')}>
              {m.byStatus.filter((x) => x.n).map((x) => <span key={x.s} style={{ flex: x.n, background: STATUS_META[x.s].pin }} />)}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-2">
              {m.byStatus.map((x) => <li key={x.s} className="flex items-center justify-between gap-2"><StatusBadge status={x.s} /><span className="tnum text-sm font-semibold">{x.n}</span></li>)}
            </ul>
          </ChartCard>

          <ChartCard title="Open jobs per worker" description="Assigned or in progress"
            table={{ head: ['Worker', 'Open jobs'], rows: loadData.map((w) => [w.name, w.Open]) }}>
            {!workers.data ? <Skeleton className="h-40" /> : (
              <div style={{ height: loadData.length * 34 + 16 }}>
                <ResponsiveContainer>
                  <BarChart data={loadData} layout="vertical" barSize={14} margin={{ top: 0, right: 28, left: 0, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={116} tick={{ ...AXIS, fill: '#16231f' }} tickLine={false} axisLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(22 35 31 / 0.05)' }} />
                    <Bar dataKey="Open" name="Open jobs" isAnimationActive={false} fill={CHART.single} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="Open" position="right" style={{ fontSize: 12, fill: '#46544f' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>
      </div>
    </>
  )
}
