import { useCallback, useEffect, useRef, useState } from 'react'
import { useDataVersion } from '@/store/dataVersion'

interface QueryState<T> { data: T | undefined; loading: boolean; error: string | null; reload: () => void }

/** Runs `fetcher` on mount and again after any write to the data store. Keeps old data on screen while refetching. */
export function useQuery<T>(fetcher: () => Promise<T>, deps: readonly unknown[] = []): QueryState<T> {
  const version = useDataVersion((s) => s.version)
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: string | null }>({ data: undefined, loading: true, error: null })
  const [tick, setTick] = useState(0)
  const latest = useRef(0)
  const run = useRef(fetcher)
  useEffect(() => { run.current = fetcher })

  useEffect(() => {
    const id = ++latest.current
    run.current().then(
      (data) => { if (id === latest.current) setState({ data, loading: false, error: null }) },
      () => { if (id === latest.current) setState((s) => ({ ...s, loading: false, error: 'Could not load this. Check your connection and try again.' })) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, tick, ...deps])

  const reload = useCallback(() => { setState((s) => ({ ...s, loading: true, error: null })); setTick((t) => t + 1) }, [])
  return { ...state, reload }
}
