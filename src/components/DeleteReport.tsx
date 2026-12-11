import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '@/api/hooks'
import { Button } from '@/components/ui'
import { jobMessage } from '@/lib/jobError'

/** Delete with a confirm step in place, so a stray tap cannot remove a report. `what` says who loses what. */
export function DeleteReport({ reportId, what, onDeleted }: { reportId: string; what: string; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setBusy(true); setError(null)
    try { await api.deleteReport(reportId); onDeleted() }
    catch (e) { setError(jobMessage(e)); setBusy(false) }
  }

  if (!asking) {
    return (
      <Button variant="quiet" onClick={() => setAsking(true)} className="border-danger/40 text-danger hover:bg-danger-bg">
        <Trash2 className="size-4" aria-hidden="true" />Delete report
      </Button>
    )
  }
  return (
    <div role="alertdialog" aria-labelledby={`del-${reportId}`} className="rounded-lg border border-danger/40 bg-danger-bg/50 p-4 transition-[opacity,translate] duration-200 ease-smooth starting:translate-y-1 starting:opacity-0">
      <p id={`del-${reportId}`} className="font-semibold text-danger">Delete this report?</p>
      <p className="mt-1 text-sm text-ink-2">{what} This cannot be undone.</p>
      {error && <p role="alert" className="mt-3 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={remove} loading={busy} className="bg-danger text-white hover:bg-danger/90">{busy ? 'Deleting' : 'Delete report'}</Button>
        <Button variant="quiet" onClick={() => { setAsking(false); setError(null) }} disabled={busy}>Keep it</Button>
      </div>
    </div>
  )
}
