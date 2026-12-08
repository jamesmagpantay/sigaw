import { useId, useState, type ReactNode } from 'react'
import { Table2, BarChart3 } from 'lucide-react'

/** Chart tokens: validated with the dataviz palette script (light surface). Lime = reported, brand green = resolved. */
export const CHART = {
  reported: '#6f9a12',
  resolved: '#0f5c4d',
  single: '#0f5c4d',
  grid: '#e6e4da',
  axis: '#66736e',
}

export interface TableData { head: string[]; rows: (string | number)[][] }

export function ChartCard({ title, description, legend, table, children, className }: {
  title: string; description?: string; legend?: ReactNode; table: TableData; children: ReactNode; className?: string
}) {
  const [asTable, setAsTable] = useState(false)
  const id = useId()
  return (
    <figure className={`rounded-lg border border-line bg-surface p-5 ${className ?? ''}`} aria-labelledby={id}>
      <figcaption className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id={id} className="text-base">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
        </div>
        <button onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-ink-2 transition-colors hover:bg-sunken">
          {asTable ? <BarChart3 className="size-4" aria-hidden="true" /> : <Table2 className="size-4" aria-hidden="true" />}
          {asTable ? 'View chart' : 'View table'}
        </button>
      </figcaption>
      {asTable ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs font-semibold text-ink-2"><tr>{table.head.map((h) => <th key={h} scope="col" className="border-b border-line px-2 py-1.5">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className={`tnum px-2 py-1.5 ${j ? 'text-ink-2' : ''}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (<>{legend && <div className="mb-2">{legend}</div>}{children}</>)}
    </figure>
  )
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
      {items.map((i) => <li key={i.label} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: i.color }} aria-hidden="true" />{i.label}</li>)}
    </ul>
  )
}

export function ChartTooltip({ active, payload, label, unit = '' }: { active?: boolean; payload?: { name?: string; value?: number; color?: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-pop">
      {label && <p className="mb-1 font-semibold">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-ink-2">
          <span className="size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          {p.name}<span className="tnum ml-auto pl-4 font-semibold text-ink">{p.value}{unit}</span>
        </p>
      ))}
    </div>
  )
}
