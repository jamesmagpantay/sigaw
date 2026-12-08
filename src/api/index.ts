import type { Api } from '@/api/types'
import { mockApi } from '@/api/mock'
import { supabaseApi } from '@/api/supabase'
import { isLiveBackend } from '@/lib/supabase'

// Screens only ever import `api`. Supabase is used when keys are configured, otherwise the offline demo data.
export const api: Api = isLiveBackend ? supabaseApi : mockApi
export type { ReportView, WorkerView, PayrollView, NewReport, NewAlert } from '@/api/types'
