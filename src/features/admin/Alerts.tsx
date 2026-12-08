import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { CheckCircle2, Send, Users } from 'lucide-react'
import { api, useQuery } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { Button, fieldClass } from '@/components/ui'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { ALERT_STYLE, ALERT_TEMPLATES, ALERT_TYPES } from '@/lib/alerts'
import { cn } from '@/lib/cn'
import type { AlertType } from '@/types'

const MAX = 240

export default function AdminAlerts() {
  const areas = useQuery(() => api.listAreas())
  const users = useQuery(() => api.listUsers())
  const alerts = useQuery(() => api.listAlerts(null))
  const [type, setType] = useState<AlertType>('advisory')
  const [areaId, setAreaId] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  useEffect(() => { if (!sent) return; const t = setTimeout(() => setSent(null), 6000); return () => clearTimeout(t) }, [sent])

  const targets = useMemo(() => (areas.data ?? []).filter((a) => !areaId || a.area_id === areaId), [areas.data, areaId])
  const audience = useMemo(() => (users.data ?? []).filter((u) => u.role !== 'admin' && targets.some((a) => a.area_id === u.area_id)).length, [users.data, targets])
  const areaName = (id: string) => areas.data?.find((a) => a.area_id === id)?.area_name ?? 'Unknown zone'
  const ready = message.trim().length >= 10 && targets.length > 0
  const S = ALERT_STYLE[type]

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true); setError(null)
    try {
      for (const a of targets) await api.createAlert({ area_id: a.area_id, alert_type: type, message: message.trim() })
      setSent(`Alert sent to ${audience} ${audience === 1 ? 'person' : 'people'} in ${targets.length === 1 ? targets[0].area_name : `all ${targets.length} zones`}.`)
      setMessage('')
    } catch { setError('The alert was not sent. Check your connection and try again.') }
    finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Alerts" description="Warn residents and workers in a zone. Each recipient gets a notification they can open from their own account." />
      <div aria-live="polite">
        {sent && <p className="mb-4 flex items-center gap-2 rounded-md bg-st-resolved-bg px-4 py-2.5 text-sm font-medium text-st-resolved"><CheckCircle2 className="size-4" aria-hidden="true" />{sent}</p>}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <form onSubmit={send} className="space-y-5 self-start rounded-lg border border-line bg-surface p-5">
          <h2 className="text-lg">New alert</h2>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Type</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              {ALERT_TYPES.map((t) => {
                const s = ALERT_STYLE[t]; const on = type === t
                return (
                  <button key={t} type="button" role="radio" aria-checked={on} onClick={() => setType(t)}
                    className={cn('flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors', on ? 'border-brand-600 bg-brand-50' : 'border-line hover:bg-sunken')}>
                    <s.icon className="size-4 shrink-0" aria-hidden="true" />{s.label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="zone" className="mb-1.5 block text-sm font-medium">Zone</label>
            <select id="zone" value={areaId} onChange={(e) => setAreaId(e.target.value)} className={cn(fieldClass, 'h-11')}>
              <option value="">All zones</option>
              {areas.data?.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="msg" className="text-sm font-medium">Message</label>
              <span className="tnum text-xs text-ink-3">{message.length}/{MAX}</span>
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Templates">
              {ALERT_TEMPLATES.map((t) => (
                <button key={t.label} type="button" onClick={() => { setType(t.type); setMessage(t.message) }}
                  className="rounded-full border border-line-strong px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:bg-sunken">{t.label}</button>
              ))}
            </div>
            <textarea autoComplete="off" id="msg" rows={4} maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Heavy rain expected tonight. Move valuables up and avoid low streets…" className={cn(fieldClass, 'py-2.5')} />
          </div>

          <div className="rounded-md bg-sunken/70 p-3">
            <p className="mb-2 text-xs font-semibold text-ink-2">Preview</p>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', S.cls)}><S.icon className="size-3.5" aria-hidden="true" />{S.label}</span>
            <p className="mt-2 min-h-5 text-sm">{message || <span className="text-ink-3">Your message appears here.</span>}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-2"><Users className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /><span>Notifies <strong className="tnum text-ink">{users.data ? audience : '…'}</strong> residents and workers. Simulated: no SMS or email is sent.</span></p>
          </div>

          {error && <ErrorState message={error} />}
          <Button type="submit" className="w-full" disabled={!ready} loading={busy}><Send className="size-4" aria-hidden="true" />{busy ? 'Sending' : 'Send alert'}</Button>
        </form>

        <section aria-labelledby="hist">
          <h2 id="hist" className="mb-3 text-lg">Sent alerts</h2>
          {alerts.error ? <ErrorState message={alerts.error} onRetry={alerts.reload} />
            : !alerts.data ? <ListSkeleton rows={3} />
            : alerts.data.length === 0 ? <EmptyState title="No alerts sent" body="Alerts you send will be listed here." />
            : <ul className="space-y-3">
                {alerts.data.map((a) => {
                  const s = ALERT_STYLE[a.alert_type]
                  return (
                    <li key={a.alert_id} className="rounded-lg border border-line bg-surface p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', s.cls)}><s.icon className="size-3.5" aria-hidden="true" />{s.label}</span>
                        <span className="text-xs text-ink-3">{areaName(a.area_id)} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</span>
                      </div>
                      <p className="mt-2">{a.message}</p>
                    </li>
                  )
                })}
              </ul>}
        </section>
      </div>
    </>
  )
}
