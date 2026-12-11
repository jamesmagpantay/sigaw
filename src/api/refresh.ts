import { forgetReferenceData, pingBackend } from '@/api/supabase'
import { isLiveBackend } from '@/lib/supabase'
import { useActivity } from '@/store/activity'
import { useConnection } from '@/store/connection'
import { useDataVersion } from '@/store/dataVersion'
import { useSession } from '@/store/session'

const STALE_MS = 25_000
const CHECK_MS = 5_000
const MIN_GAP_MS = 5_000
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
const isLive = () => isLiveBackend && useConnection.getState().mode === 'live'

/** Resolves once every running read has finished (15 s at most). */
async function settled() {
  await wait(120) // the screens start their reads just after the version changes
  const until = Date.now() + 15_000
  while (useActivity.getState().pending > 0 && Date.now() < until) await wait(80)
}

/** Reload everything on screen from the server. False when it could not be reached; what is on screen then stays. */
export async function reloadAll(): Promise<boolean> {
  // Check the connection first: a failed read would switch the whole session to demo data.
  if (isLive() && !(await pingBackend())) return false
  useActivity.setState({ failed: false })
  forgetReferenceData()
  useDataVersion.getState().bump()
  await settled()
  return !useActivity.getState().failed
}

/** Safety net under realtime: refetch data older than about 30 s while the tab is visible, and as soon as the user comes back to it. */
export function startAutoRefresh() {
  if (!isLiveBackend) return
  let last = Date.now()
  let checking = false
  useDataVersion.subscribe(() => { last = Date.now() })
  const refresh = async (gap: number) => {
    if (checking || document.hidden || !isLive() || !useSession.getState().user) return
    if (Date.now() - last < gap || useActivity.getState().pending > 0) return
    checking = true
    try { if (await pingBackend()) useDataVersion.getState().bump() } finally { checking = false }
  }
  window.setInterval(() => void refresh(STALE_MS), CHECK_MS)
  const back = () => void refresh(MIN_GAP_MS)
  document.addEventListener('visibilitychange', back)
  window.addEventListener('focus', back)
  window.addEventListener('online', back)
}
