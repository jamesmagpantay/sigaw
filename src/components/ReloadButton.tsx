import { useEffect, useState } from 'react'
import { Check, RefreshCw, TriangleAlert } from 'lucide-react'
import { reloadAll } from '@/api/refresh'
import { cn } from '@/lib/cn'

const LOOK = {
  idle: { label: 'Reload', icon: RefreshCw },
  busy: { label: 'Reloading', icon: RefreshCw },
  done: { label: 'Up to date', icon: Check },
  failed: { label: 'No connection', icon: TriangleAlert },
}

/** Fetches fresh data for whatever is on screen, without reloading the page. `compact` shows only the icon. */
export function ReloadButton({ compact, onDark, className }: { compact?: boolean; onDark?: boolean; className?: string }) {
  const [state, setState] = useState<keyof typeof LOOK>('idle')
  useEffect(() => {
    if (state !== 'done' && state !== 'failed') return
    const t = window.setTimeout(() => setState('idle'), state === 'done' ? 1600 : 4000)
    return () => window.clearTimeout(t)
  }, [state])

  async function run() {
    if (state === 'busy') return
    setState('busy')
    // Half a second at least, so a fast reload is still seen to have happened.
    const [ok] = await Promise.all([reloadAll().catch(() => false), new Promise((r) => setTimeout(r, 500))])
    setState(ok ? 'done' : 'failed')
  }

  const { label, icon: Icon } = LOOK[state]
  return (
    <button type="button" onClick={run} aria-label="Reload data" title={state === 'failed' ? 'Could not reload. Check your connection and try again.' : 'Reload data'} aria-busy={state === 'busy'}
      className={cn('inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md transition-[background-color,color,scale] duration-150 ease-out-expo active:scale-95', onDark ? 'text-brand-100 hover:bg-white/10' : 'text-ink-2 hover:bg-sunken',
        compact ? 'size-11' : 'h-9 px-2 text-xs font-semibold', state === 'done' && (onDark ? 'text-signal' : 'text-st-resolved'), state === 'failed' && (onDark ? 'text-danger-bg' : 'text-danger'), className)}>
      <span key={Icon === RefreshCw ? 'reload' : state} className="transition-[opacity,scale] duration-200 ease-smooth starting:scale-75 starting:opacity-0">
        <Icon className={cn(compact ? 'size-5' : 'size-4', state === 'busy' && 'animate-spin')} strokeWidth={1.75} aria-hidden="true" />
      </span>
      {!compact && <span aria-hidden="true">{label}</span>}
      <span role="status" className="sr-only">{state === 'idle' ? '' : state === 'failed' ? 'Could not reload. Check your connection.' : label}</span>
    </button>
  )
}
