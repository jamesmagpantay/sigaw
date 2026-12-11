import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { buildSeed, type Db } from '@/data/seed'
import { useDataVersion } from '@/store/dataVersion'

interface MockDbState extends Db {
  /** Bumped on every write so query hooks know to refetch. */
  version: number
  commit: (mutate: (db: Db) => Partial<Db>) => void
  reset: () => void
}

export const useMockDb = create<MockDbState>()(
  persist(
    (set, get) => ({
      ...buildSeed(),
      version: 0,
      commit(mutate) {
        const { areas, categories, users, reports, entries, photos, assignments, alerts, notifications, payroll } = get()
        const patch = mutate({ areas, categories, users, reports, entries, photos, assignments, alerts, notifications, payroll })
        set((s) => ({ ...patch, version: s.version + 1 }))
        useDataVersion.getState().bump()
      },
      reset: () => { set((s) => ({ ...buildSeed(), version: s.version + 1 })); useDataVersion.getState().bump() },
    }),
    {
      name: 'sigaw.mockdb.v5',
      partialize: ({ areas, categories, users, reports, entries, photos, assignments, alerts, notifications, payroll }) =>
        ({ areas, categories, users, reports, entries, photos, assignments, alerts, notifications, payroll }),
    },
  ),
)
