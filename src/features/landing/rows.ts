import type { ReportStatus } from '@/types'

export interface Row { id: string; cat: string; area: string; status: ReportStatus; when: string; fresh?: boolean }

export const BASE_ROWS: Row[] = [
  { id: 'a', cat: 'Road damage', area: 'Pureza and Magsaysay', status: 'in_progress', when: '3 days ago' },
  { id: 'b', cat: 'Overgrown grass', area: 'Old Sta. Mesa', status: 'assigned', when: '3 days ago' },
  { id: 'c', cat: 'Open manhole', area: 'Aurora and Teresa', status: 'pending', when: '4 days ago' },
  { id: 'd', cat: 'Flooding', area: 'PUP and V. Mapa', status: 'resolved', when: '6 days ago' },
]
