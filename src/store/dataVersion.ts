import { create } from 'zustand'

/** Bumped after any write (or realtime event) so query hooks refetch, whichever backend is active. */
export const useDataVersion = create<{ version: number; bump: () => void }>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}))
