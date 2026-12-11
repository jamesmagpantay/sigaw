import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { fieldClass } from '@/components/ui'
import { ROLE_LABEL } from '@/data/accounts'
import { cn } from '@/lib/cn'
import type { Role } from '@/types'

const ROLES: (Role | 'all')[] = ['all', 'citizen', 'worker', 'admin']
const TONE: Record<Role, string> = { citizen: 'bg-st-assigned-bg text-st-assigned', worker: 'bg-st-progress-bg text-st-progress', admin: 'bg-brand-100 text-brand-800' }

export default function AdminUsers() {
  const { data, error, reload } = useQuery(() => api.listUsers())
  const [role, setRole] = useState<Role | 'all'>('all')
  const [q, setQ] = useState('')
  const rows = useMemo(() => (data ?? []).filter((u) => (role === 'all' || u.role === role)
    && (!q || `${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.full_name.localeCompare(b.full_name)), [data, role, q])

  return (
    <>
      <PageHeader title="Users" description="Everyone with an account in this LGU. Accounts are seeded for the demo; creating users is not part of it." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Filter by role" className="flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <button key={r} role="tab" aria-selected={role === r} onClick={() => setRole(r)}
              className={cn('rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', role === r ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken')}>
              {r === 'all' ? 'All' : `${ROLE_LABEL[r]}s`}<span className="tnum ml-1.5 opacity-75">{data ? (r === 'all' ? data.length : data.filter((u) => u.role === r).length) : ''}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input autoComplete="off" type="search" aria-label="Search users" placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} className={cn(fieldClass, 'h-10 pl-9')} />
        </div>
      </div>
      {error ? <ErrorState message={error} onRetry={reload} />
        : !data ? <Skeleton className="h-96" />
        : rows.length === 0 ? <EmptyState title="No users match" body="Clear the search or pick another role." />
        : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="stack-table w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line bg-sunken/60 text-xs font-semibold text-ink-2"><tr>{['Name', 'Email', 'Role', 'Zone'].map((h) => <th key={h} scope="col" className="px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((u) => (
                  <tr key={u.user_id} className="hover:bg-sunken/60">
                    <td data-primary className="px-4 py-3 font-semibold">{u.full_name}</td>
                    <td data-label="Email" className="px-4 py-3 text-ink-2">{u.email}</td>
                    <td data-label="Role" className="px-4 py-3"><span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', TONE[u.role])}>{ROLE_LABEL[u.role]}</span></td>
                    <td data-label="Zone" className="px-4 py-3 text-ink-2">{u.area?.area_name ?? (u.role === 'admin' ? 'All zones' : 'None')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </>
  )
}
