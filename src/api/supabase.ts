import { activeCrew, leadOf } from '@/lib/crew'
import type { Alert, Area, AppUser, Assignment, HazardCategory, Notification, Payroll, Report, ReportEntry, ReportPhoto } from '@/types'
import type { Api, ReportView } from '@/api/types'
import { supabase } from '@/lib/supabase'
import { useSession } from '@/store/session'
import { JobError } from '@/lib/jobError'
import { useDataVersion } from '@/store/dataVersion'
import { periodStart } from '@/lib/payPeriod'
import { mainPhotosFirst } from '@/lib/cluster'

const sb = () => { if (!supabase) throw new Error('Supabase is not configured'); return supabase }
const ok = <T,>({ data, error }: { data: T; error: { message: string } | null }): T => { if (error) throw new Error(error.message); return data }
const bump = () => useDataVersion.getState().bump()

// Reference data changes rarely; cache per session. `users` is everyone for the admin, and only themselves for others.
let refs: Promise<{ areas: Area[]; categories: HazardCategory[]; users: AppUser[] }> | null = null
const loadRefs = () => (refs ??= Promise.all([
  sb().from('area').select('area_id, area_name, city_muni, lgu_name').order('area_name').then(ok),
  sb().from('hazard_category').select('*').order('name').then(ok),
  sb().from('app_user').select('*').then(ok),
]).then(([areas, categories, users]) => ({ areas: areas as Area[], categories: categories as HazardCategory[], users: users as AppUser[] }))
  .catch((e) => { refs = null; throw e }))

// What one person may read must not linger for the next one to sign in on this browser.
let viewer = useSession.getState().user?.user_id
useSession.subscribe(({ user }) => {
  if (user?.user_id === viewer) return
  viewer = user?.user_id
  refs = null; helpers = null
  bump()
})

/** Names of the workers on this citizen's own reports. Empty until migration 008 is in place, when everyone's names are still readable. */
let helpers: Promise<Map<string, string>> | null = null
const loadHelpers = () => (helpers ??= Promise.resolve(sb().rpc('my_report_workers')).then(({ data }) =>
  new Map(((data ?? []) as { user_id: string; full_name: string }[]).map((p) => [p.user_id, p.full_name]))))

type Row = Report & { report_photo: ReportPhoto[]; assignment: Assignment[]; report_entry: ReportEntry[] }
const SELECT = '*, report_photo(*), assignment(*), report_entry(*)'

async function toView(rows: Row[]): Promise<ReportView[]> {
  const { areas, categories, users } = await loadRefs()
  const byId = new Map(users.map((u) => [u.user_id, u]))
  const strangers = rows.flatMap((r) => r.assignment.map((a) => a.worker_id)).filter((id) => !byId.has(id))
  let names = strangers.length ? await loadHelpers() : new Map<string, string>()
  // A worker who took the job since the last look is not in the cached names yet.
  if (strangers.some((id) => !names.has(id))) { helpers = null; names = await loadHelpers() }
  const me = (await sb().auth.getSession()).data.session?.user.id
  const worker = (id: string): AppUser => byId.get(id) ?? { user_id: id, area_id: null, full_name: names.get(id) ?? 'an LGU worker', email: '', role: 'worker' }
  return rows.map(({ report_photo, assignment, report_entry, ...r }) => {
    const photos = [...report_photo].sort(mainPhotosFirst)
    const crew = activeCrew(assignment).map((a) => ({ ...a, worker: worker(a.worker_id) }))
    return {
      ...r,
      category: categories.find((c) => c.category_id === r.category_id)!,
      area: areas.find((a) => a.area_id === r.area_id) ?? null,
      reporter: (r.user_id && byId.get(r.user_id)) || null,
      photos,
      entries: [...report_entry].sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((e) => ({ ...e, photos: photos.filter((p) => p.entry_id === e.entry_id) })),
      assignment: leadOf(crew, me, r.status),
      assignments: crew,
    }
  })
}

async function upload(dataUrl: string, path: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type.includes('svg') ? 'svg' : 'jpg'
  const full = `${path}.${ext}`
  ok(await sb().storage.from('report-photos').upload(full, blob, { contentType: blob.type, upsert: true }))
  return sb().storage.from('report-photos').getPublicUrl(full).data.publicUrl
}

const NOT_YOURS = 'This job is no longer assigned to you.'

/** The signed-in worker's assignment on this report, if it is still theirs. */
async function currentAssignmentId(report_id: string): Promise<string> {
  const { data } = await sb().auth.getSession()
  const rows = ok(await sb().from('assignment').select('assignment_id').eq('report_id', report_id)
    .eq('worker_id', data.session?.user.id ?? '').is('replaced_at', null).limit(1))
  if (!rows?.length) { bump(); throw new JobError(NOT_YOURS) }
  return rows[0].assignment_id
}

/**
 * accept_report() and assign_report() lock the report, so two people cannot give out the same job at once.
 * Their refusals (P0001) are written for the user; a unique index (23505) is the last line of defense.
 */
async function jobCall(fn: 'accept_report' | 'assign_report' | 'add_report_worker', args: Record<string, string | null>): Promise<void> {
  const { error } = await sb().rpc(fn, args)
  bump() // also after a refusal, so the screen shows who has the job now
  if (!error) return
  if (error.code === 'P0001') throw new JobError(error.message)
  if (error.code === '23505') throw new JobError('Another worker already has this job.')
  if (error.code === 'PGRST202') throw new JobError(`Job assignment is not set up on the server yet (database migration ${fn === 'add_report_worker' ? '009' : '004'}).`)
  throw new Error(error.message)
}

export const supabaseApi: Api = {
  listAreas: async () => (await loadRefs()).areas,
  listCategories: async () => (await loadRefs()).categories,
  async saveCategory(input) {
    const body = { name: input.name.trim(), description: input.description.trim() || null }
    const q = input.category_id ? sb().from('hazard_category').update(body).eq('category_id', input.category_id) : sb().from('hazard_category').insert(body)
    const { data, error } = await q.select().single()
    if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'A category with that name already exists.' : error.message)
    refs = null; bump()
    return data as HazardCategory
  },
  async deleteCategory(id) {
    const { error } = await sb().from('hazard_category').delete().eq('category_id', id)
    if (error) throw new Error(/foreign key|violates/i.test(error.message) ? 'Reports still use this category, so it cannot be deleted.' : error.message)
    refs = null; bump()
  },
  async updateArea(id, patch) {
    ok(await sb().from('area').update({ area_name: patch.area_name.trim(), lgu_name: patch.lgu_name.trim() }).eq('area_id', id))
    refs = null; bump()
  },

  async listReports(f = {}) {
    let q = sb().from('report').select(f.worker_id ? `${SELECT}, mine:assignment!inner(worker_id)` : SELECT)
    if (f.status) q = q.eq('status', f.status)
    if (f.area_id) q = q.eq('area_id', f.area_id)
    if (f.user_id) {
      // Their own reports plus threads they joined with a merged follow-up.
      const joined = (ok(await sb().from('report_entry').select('report_id').eq('user_id', f.user_id)) as { report_id: string }[]).map((e) => e.report_id)
      q = joined.length ? q.or(`user_id.eq.${f.user_id},report_id.in.(${joined.join(',')})`) : q.eq('user_id', f.user_id)
    }
    if (f.worker_id) q = q.eq('mine.worker_id', f.worker_id)
    const rows = ok(await q.order('created_at', { ascending: false })) as unknown as Row[]
    return toView(rows)
  },
  async listReportsInViewport({ bbox: [west, south, east, north], status, areaId }) {
    // reports_in_viewport() uses the PostGIS && operator with ST_MakeEnvelope, so only visible rows leave the database.
    const rows = ok(await sb().rpc('reports_in_viewport', {
      p_west: west, p_south: south, p_east: east, p_north: north, p_status: status?.length ? status : null, p_area: areaId ?? null,
    }).select(SELECT).order('created_at', { ascending: false })) as unknown as Row[]
    return toView(rows)
  },
  async getReport(id) {
    const rows = ok(await sb().from('report').select(SELECT).eq('report_id', id).limit(1)) as unknown as Row[]
    return (await toView(rows))[0] ?? null
  },

  async createReport(input) {
    // submit_report() runs in one transaction: it merges into an open same-category report within 50 m
    // (PostGIS ST_DWithin), or creates a new report.
    const rows = ok(await sb().rpc('submit_report', {
      p_category: input.category_id, p_description: input.description, p_lat: input.latitude, p_lng: input.longitude,
    })) as { out_report_id: string; out_entry_id: string | null; out_merged: boolean }[]
    const row = rows?.[0]
    if (!row) throw new Error('The report could not be saved.')
    const report_id = row.out_report_id
    const entry_id = row.out_entry_id
    const tag = entry_id ?? 'main'
    const urls = await Promise.all(input.photos.map((p, i) => (p.startsWith('data:') ? upload(p, `${report_id}/${tag}-${i}`) : Promise.resolve(p))))
    if (urls.length) ok(await sb().from('report_photo').insert(urls.map((image_url) => ({ report_id, entry_id, image_url }))))
    const report = await this.getReport(report_id)
    bump()
    return { report: report!, merged: row.out_merged }
  },

  assignWorker: (report_id, worker_id, current) => jobCall('assign_report', { p_report: report_id, p_worker: worker_id, p_current: current }),
  addWorker: (report_id, worker_id) => jobCall('add_report_worker', { p_report: report_id, p_worker: worker_id }),
  async deleteReport(report_id) {
    const { error } = await sb().rpc('delete_report', { p_report: report_id })
    bump()
    if (!error) return
    if (error.code === 'P0001') throw new JobError(error.message)
    if (error.code === 'PGRST202') throw new JobError('Deleting reports is not set up on the server yet (database migration 010).')
    throw new Error(error.message)
  },
  acceptReport: (report_id) => jobCall('accept_report', { p_report: report_id }),
  async startWork(report_id) {
    await currentAssignmentId(report_id)
    ok(await sb().from('report').update({ status: 'in_progress' }).eq('report_id', report_id).eq('status', 'assigned'))
    bump()
  },
  async resolveReport(report_id, action_taken, proof) {
    const id = await currentAssignmentId(report_id)
    const proof_photo_url = proof.startsWith('data:') ? await upload(proof, `${report_id}/proof`) : proof
    // No row comes back when the job was given to someone else while the photo uploaded.
    const rows = ok(await sb().from('assignment').update({ action_taken, proof_photo_url, resolved_at: new Date().toISOString() })
      .eq('assignment_id', id).is('replaced_at', null).select('assignment_id'))
    bump()
    if (!rows?.length) throw new JobError(NOT_YOURS)
  },

  async listNotifications(user_id) {
    return ok(await sb().from('notification').select('*').eq('user_id', user_id).order('sent_at', { ascending: false })) as Notification[]
  },
  async markNotificationsRead(user_id) {
    ok(await sb().from('notification').update({ is_read: true }).eq('user_id', user_id).eq('is_read', false))
    bump()
  },

  async listAlerts(area_id) {
    let q = sb().from('alert').select('*')
    if (area_id) q = q.eq('area_id', area_id)
    return ok(await q.order('created_at', { ascending: false })) as Alert[]
  },
  async createAlert(input) {
    const row = ok(await sb().from('alert').insert({ ...input, report_id: input.report_id ?? null }).select().single()) as Alert
    bump()
    return row
  },

  async listWorkers() {
    const { areas, users } = await loadRefs()
    const rows = ok(await sb().from('assignment').select('*, report!inner(status)')) as unknown as { worker_id: string; replaced_at: string | null; resolved_at: string | null; report: { status: string } }[]
    return users.filter((u) => u.role === 'worker').map((w) => {
      const mine = rows.filter((r) => r.worker_id === w.user_id && !r.replaced_at)
      const resolved = mine.filter((r) => r.resolved_at || r.report.status === 'resolved').length
      return { ...w, area: areas.find((a) => a.area_id === w.area_id) ?? null, open: mine.length - resolved, resolved }
    })
  },
  async listUsers() {
    const { areas, users } = await loadRefs()
    return users.map((u) => ({ ...u, area: areas.find((a) => a.area_id === u.area_id) ?? null }))
  },

  async listPayroll(f = {}) {
    const { users } = await loadRefs()
    let q = sb().from('payroll').select('*')
    if (f.worker_id) q = q.eq('worker_id', f.worker_id)
    const rows = ok(await q) as Payroll[]
    return rows.map((p) => ({ ...p, worker: users.find((u) => u.user_id === p.worker_id)! }))
  },
  async processPayroll(admin_id, pay_period, { method, ref }) {
    if (!ref.trim()) throw new Error('A reference number is required to mark payroll as paid.')
    const rows = ok(await sb().from('payroll').update({ status: 'paid', admin_id, paid_at: new Date().toISOString(), pay_method: method, pay_ref: ref.trim(), received_at: null, dispute_note: null })
      .eq('pay_period', pay_period).eq('status', 'pending').select('payroll_id'))
    bump()
    return rows?.length ?? 0
  },
  async respondToPayment(payroll_id, answer) {
    ok(await sb().rpc('respond_to_payment', { p_payroll: payroll_id, p_received: answer.received, p_note: answer.received ? null : answer.note }))
    bump()
  },

  async openPayPeriod(admin_id, pay_period) {
    const { users } = await loadRefs()
    const all = ok(await sb().from('payroll').select('*')) as Payroll[]
    const rows = users.filter((u) => u.role === 'worker' && !all.some((p) => p.worker_id === u.user_id && p.pay_period === pay_period)).map((w) => {
      const last = all.filter((p) => p.worker_id === w.user_id).sort((a, b) => periodStart(b.pay_period) - periodStart(a.pay_period))[0]
      const days_worked = 15, daily_rate = last?.daily_rate ?? 540
      return { worker_id: w.user_id, admin_id, amount: days_worked * daily_rate, days_worked, daily_rate, deductions: 0, pay_period, status: 'pending' }
    })
    if (rows.length) ok(await sb().from('payroll').insert(rows))
    bump()
    return rows.length
  },

  async resetDemo() { throw new Error('With Supabase, reset the demo data by running "npm run seed".') },
}

/** Areas, categories and users are cached for the session; this makes the next read fetch them again. */
export const forgetReferenceData = () => { refs = null; helpers = null }

/** A tiny read to see if the server answers, so a background refresh never trips the offline switch. */
export async function pingBackend(): Promise<boolean> {
  if (!supabase || !navigator.onLine) return false
  try {
    const { error } = await supabase.from('area').select('area_id').limit(1).retry(false).abortSignal(AbortSignal.timeout(6000))
    return !error
  } catch { return false }
}

/**
 * Push realtime changes into the same refetch signal the mock adapter uses. One channel per table: Supabase rejects a
 * whole channel when one of its tables is not published, which would silence the others too.
 */
export function startRealtime() {
  const client = supabase
  if (!client) return
  let t: ReturnType<typeof setTimeout> | undefined
  const poke = () => { clearTimeout(t); t = setTimeout(bump, 150) }
  for (const table of ['report', 'report_entry', 'assignment', 'notification']) {
    client.channel(`sigaw-${table}`).on('postgres_changes', { event: '*', schema: 'public', table }, poke).subscribe()
  }
}
