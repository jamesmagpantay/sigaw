import { create } from 'zustand'

/** How many reads are running, and whether any failed since the last reload began. Drives the reload button. */
export const useActivity = create<{ pending: number; failed: boolean }>(() => ({ pending: 0, failed: false }))

export async function tracked<T>(read: () => Promise<T>): Promise<T> {
  useActivity.setState((s) => ({ pending: s.pending + 1 }))
  try { return await read() }
  catch (e) { useActivity.setState({ failed: true }); throw e }
  finally { useActivity.setState((s) => ({ pending: s.pending - 1 })) }
}
