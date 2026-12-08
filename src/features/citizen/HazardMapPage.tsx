import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useQuery } from '@/api/hooks'
import { useSession } from '@/store/session'
import { PageHeader } from '@/components/PageHeader'
import { HazardMap } from '@/components/HazardMap'
import { StatusBadge } from '@/components/StatusBadge'
import { ErrorState, Skeleton } from '@/components/states'
import { STATUS_META, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/cn'

export default function HazardMapPage() {
  const user = useSession((s) => s.user)!
  const { data, error, reload } = useQuery(() => api.listReports({ area_id: user.area_id ?? undefined }), [user.area_id])
  const cats = useQuery(() => api.listCategories())
  const [cat, setCat] = useState<string>('all')
  const [selected, setSelected] = useState<string | null>(null)
  const shown = data?.filter((r) => cat === 'all' || r.category_id === cat) ?? []
  const sel = shown.find((r) => r.report_id === selected)

  return (
    <>
      <PageHeader title="Hazard map" description="Reports in your area, from you and your neighbors. Dashed lines mark the LGU zones." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {[{ category_id: 'all', name: 'All hazards' }, ...(cats.data ?? [])].map((c) => (
          <button key={c.category_id} aria-pressed={cat === c.category_id} onClick={() => setCat(c.category_id)}
            className={cn('rounded-full border px-3 py-1.5 text-sm font-medium transition-colors', cat === c.category_id ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
            {c.name}
          </button>
        ))}
      </div>
      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? <Skeleton className="h-[32rem]" /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <HazardMap reports={shown} selectedId={selected} onSelect={setSelected} className="h-[32rem]" />
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="mb-2 text-sm font-semibold">Status</p>
              <ul className="space-y-1.5 text-sm">
                {STATUS_ORDER.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ background: STATUS_META[s].pin }} aria-hidden="true" />
                    {STATUS_META[s].label}<span className="tnum ml-auto text-ink-3">{shown.filter((r) => r.status === s).length}</span>
                  </li>
                ))}
              </ul>
            </div>
            {sel ? (
              <div className="rounded-lg border border-line bg-surface p-4">
                <img src={sel.photos[0]?.image_url} alt="" width={480} height={320} decoding="async" className="mb-3 aspect-[3/2] w-full rounded-md object-cover" />
                <div className="flex items-center justify-between gap-2"><p className="font-semibold">{sel.category.name}</p><StatusBadge status={sel.status} /></div>
                <p className="mt-1 line-clamp-3 text-sm text-ink-2">{sel.description}</p>
                {sel.user_id === user.user_id && <Link to={`/citizen/reports/${sel.report_id}`} className="mt-3 inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline">Open your report</Link>}
              </div>
            ) : <p className="px-1 text-sm text-ink-2">Select a pin to see the report.</p>}
          </div>
        </div>
      )}
    </>
  )
}
