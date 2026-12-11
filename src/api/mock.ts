import type { Alert, Assignment, Notification, Payroll, Report, ReportEntry, ReportPhoto } from '@/types'
import type { Api, ReportView } from '@/api/types'
import { useMockDb } from '@/store/mockDb'
import { routeToArea } from '@/data/areas'
import { haversineMeters, MERGE_RADIUS_M, mainPhotosFirst, maxTier, radiusForCount, tierForCount } from '@/lib/cluster'
import { JobError } from '@/lib/jobError'
import { activeCrew, leadOf } from '@/lib/crew'
import { cityOfArea, cityOfReport, metersFromArea, NEARBY_M } from '@/lib/nearby'
import { isValidPeriod, periodStart } from '@/lib/payPeriod'
import { netPay } from '@/lib/payroll'
import { useSession } from '@/store/session'

const delay = <T,>(v: T, ms = 140) => new Promise<T>((r) => setTimeout(() => r(v), ms))
const db = () => useMockDb.getState()
const commit = db().commit
let counter = 0
const newId = () => `${Date.now().toString(16)}-${(counter++).toString(16)}-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`
const areaOf = (id: string | null) => db().areas.find((a) => a.area_id === id) ?? null

const OTHER_CITY = 'This job is in another city. Only workers of that city can take it.'
/** Everyone on the job: assignments that were not replaced. */
const crewOf = (report_id: string): Assignment[] => activeCrew(db().assignments.filter((a) => a.report_id === report_id))
/** The reporter and everyone who joined the thread with a follow-up: the people told when work starts and finishes. */
const threadPeople = (rep: Report): string[] => [...new Set([rep.user_id, ...db().entries.filter((e) => e.report_id === rep.report_id).map((e) => e.user_id)])]
const newAssignment = (report_id: string, worker_id: string, assigned_at: string): Assignment =>
  ({ assignment_id: newId(), report_id, worker_id, assigned_at, action_taken: null, proof_photo_url: null, resolved_at: null, replaced_at: null })

/** Start and resolve only work for a worker who is on the job and has not finished their part. */
function requireHolder(report_id: string): Assignment {
  const a = crewOf(report_id).find((x) => x.worker_id === useSession.getState().user?.user_id)
  if (!a) throw new JobError('This job is no longer assigned to you.')
  if (a.resolved_at) throw new JobError('You already finished your part of this job.')
  return a
}

/** A report as the signed-in person may see it: only the admin and the reporter know who filed it (same as the database rules). */
function view(r: Report): ReportView {
  const me = useSession.getState().user
  const known = me?.role === 'admin' || (!!r.user_id && r.user_id === me?.user_id)
  const { users, photos, entries } = db()
  const crew = crewOf(r.report_id).map((a) => ({ ...a, worker: users.find((u) => u.user_id === a.worker_id)! }))
  const area = areaOf(r.area_id)
  const own = photos.filter((p) => p.report_id === r.report_id).sort(mainPhotosFirst)
  return {
    ...r,
    user_id: known ? r.user_id : null,
    category: db().categories.find((c) => c.category_id === r.category_id)!,
    area,
    reporter: (known && users.find((u) => u.user_id === r.user_id)) || null,
    photos: own,
    entries: entries.filter((e) => e.report_id === r.report_id).sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ ...e, photos: own.filter((p) => p.entry_id === e.entry_id) })),
    assignment: leadOf(crew, me?.user_id, r.status),
    assignments: crew,
  }
}

export const mockApi: Api = {
  listAreas: () => delay([...db().areas]),
  listCategories: () => delay([...db().categories].sort((a, b) => a.name.localeCompare(b.name))),
  saveCategory: async (input) => {
    const row = { category_id: input.category_id ?? newId(), name: input.name.trim(), description: input.description.trim() || null }
    if (db().categories.some((c) => c.name.toLowerCase() === row.name.toLowerCase() && c.category_id !== row.category_id)) throw new Error('A category with that name already exists.')
    commit((d) => ({ categories: input.category_id ? d.categories.map((c) => (c.category_id === row.category_id ? row : c)) : [...d.categories, row] }))
    return delay(row, 250)
  },
  deleteCategory: async (id) => {
    if (db().reports.some((r) => r.category_id === id)) throw new Error('Reports still use this category, so it cannot be deleted.')
    commit((d) => ({ categories: d.categories.filter((c) => c.category_id !== id) }))
    return delay(undefined, 200)
  },
  updateArea: async (id, patch) => {
    commit((d) => ({ areas: d.areas.map((a) => (a.area_id === id ? { ...a, area_name: patch.area_name.trim(), lgu_name: patch.lgu_name.trim() } : a)) }))
    return delay(undefined, 250)
  },

  listReports: async (f = {}) => {
    const { reports, assignments, entries } = db()
    const mine = f.worker_id
      ? new Set(assignments.filter((a) => a.worker_id === f.worker_id && !a.replaced_at).map((a) => a.report_id))
      : null
    // A citizen's list also holds threads they joined with a merged follow-up.
    const joined = f.user_id ? new Set(entries.filter((e) => e.user_id === f.user_id).map((e) => e.report_id)) : null
    const rows = reports
      .filter((r) => (!f.status || r.status === f.status) && (!f.area_id || r.area_id === f.area_id)
        && (!f.user_id || r.user_id === f.user_id || !!joined?.has(r.report_id)) && (!mine || mine.has(r.report_id)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(view)
    return delay(rows)
  },
  listReportsInViewport: async ({ bbox: [west, south, east, north], status, areaId }) => {
    const rows = db().reports
      .filter((r) => r.longitude >= west && r.longitude <= east && r.latitude >= south && r.latitude <= north
        && (!status?.length || status.includes(r.status)) && (!areaId || r.area_id === areaId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(view)
    return delay(rows)
  },
  getReport: async (id) => {
    const r = db().reports.find((x) => x.report_id === id)
    return delay(r ? view(r) : null)
  },

  createReport: async (input) => {
    const now = new Date().toISOString()
    // Same category, still open, within 50 m: join that thread instead of adding a duplicate pin.
    const parent = db().reports
      .filter((r) => r.category_id === input.category_id && r.status !== 'resolved')
      .map((r) => ({ r, d: haversineMeters(r.latitude, r.longitude, input.latitude, input.longitude) }))
      .filter((x) => x.d <= MERGE_RADIUS_M)
      .sort((x, y) => x.d - y.d)[0]?.r

    if (parent) {
      const entry: ReportEntry = {
        entry_id: newId(), report_id: parent.report_id, user_id: input.user_id, description: input.description, created_at: now,
      }
      const photos: ReportPhoto[] = input.photos.map((image_url) => ({
        photo_id: newId(), report_id: parent.report_id, entry_id: entry.entry_id, image_url, uploaded_at: now,
      }))
      const count = parent.report_count + 1
      const updated: Report = {
        ...parent, report_count: count,
        severity_tier: maxTier(parent.severity_tier, tierForCount(count)),
        impact_radius_m: Math.max(parent.impact_radius_m, radiusForCount(count)),
      }
      commit((d) => ({
        reports: d.reports.map((r) => (r.report_id === parent.report_id ? updated : r)),
        entries: [...d.entries, entry], photos: [...d.photos, ...photos],
      }))
      return delay({ report: view(updated), merged: true }, 400)
    }

    const report: Report = {
      report_id: newId(), user_id: input.user_id, category_id: input.category_id,
      area_id: routeToArea(input.latitude, input.longitude),
      description: input.description, latitude: input.latitude, longitude: input.longitude,
      status: 'pending', created_at: now,
      report_count: 1, severity_tier: 1, impact_radius_m: radiusForCount(1),
    }
    const photos: ReportPhoto[] = input.photos.map((image_url) => ({
      photo_id: newId(), report_id: report.report_id, entry_id: null, image_url, uploaded_at: now,
    }))
    commit((d) => ({ reports: [report, ...d.reports], photos: [...d.photos, ...photos] }))
    return delay({ report: view(report), merged: false }, 400)
  },

  assignWorker: async (report_id, worker_id, current) => {
    const rep = db().reports.find((r) => r.report_id === report_id)
    const worker = db().users.find((u) => u.user_id === worker_id && u.role === 'worker')
    if (!rep || !worker) throw new JobError('This report or worker no longer exists.')
    if (rep.status === 'resolved') throw new JobError('This report has already been resolved.')
    const crew = crewOf(report_id)
    const holder = current ? crew.find((a) => a.worker_id === current) : undefined
    if (current && !holder) throw new JobError('That worker is no longer on this job. Nothing was changed.')
    if (!current && crew.length) throw new JobError('This job already has a crew. Check it and try again.')
    if (holder?.resolved_at) throw new JobError('That worker has already finished their part.')
    if (crew.some((a) => a.worker_id === worker_id)) throw new JobError('This worker is already on this job.')
    if (cityOfArea(worker.area_id) !== cityOfReport(rep)) throw new JobError(OTHER_CITY)
    const now = new Date().toISOString()
    const note = (user_id: string, message: string): Notification => ({ notif_id: newId(), user_id, alert_id: null, report_id, message, is_read: false, sent_at: now })
    const others = crew.filter((a) => a !== holder).length
    commit((d) => ({
      assignments: [...d.assignments.map((a) => (a === holder ? { ...a, replaced_at: now } : a)), newAssignment(report_id, worker_id, now)],
      // With nobody else on the job the new worker starts from the beginning.
      reports: d.reports.map((r) => (r.report_id === report_id && !others ? { ...r, status: 'assigned' } : r)),
      notifications: [
        ...(!crew.length ? threadPeople(rep).map((u) => note(u, 'A worker has been assigned to your report.')) : []), note(worker_id, 'You have a new assignment.'),
        ...(holder ? [note(holder.worker_id, 'One of your jobs was given to another worker.')] : []), ...d.notifications,
      ],
    }))
    return delay(undefined)
  },

  addWorker: async (report_id, worker_id) => {
    const rep = db().reports.find((r) => r.report_id === report_id)
    const worker = db().users.find((u) => u.user_id === worker_id && u.role === 'worker')
    if (!rep || !worker) throw new JobError('This report or worker no longer exists.')
    if (rep.status === 'resolved') throw new JobError('This report has already been resolved.')
    if (crewOf(report_id).some((a) => a.worker_id === worker_id)) throw new JobError('This worker is already on this job.')
    if (cityOfArea(worker.area_id) !== cityOfReport(rep)) throw new JobError(OTHER_CITY)
    const now = new Date().toISOString()
    const first = rep.status === 'pending'
    const note = (user_id: string, message: string): Notification => ({ notif_id: newId(), user_id, alert_id: null, report_id, message, is_read: false, sent_at: now })
    commit((d) => ({
      assignments: [...d.assignments, newAssignment(report_id, worker_id, now)],
      reports: d.reports.map((r) => (r.report_id === report_id && first ? { ...r, status: 'assigned' } : r)),
      notifications: [...(first ? threadPeople(rep).map((u) => note(u, 'A worker has been assigned to your report.')) : []), note(worker_id, 'You have a new assignment.'), ...d.notifications],
    }))
    return delay(undefined)
  },

  removeWorker: async (report_id, worker_id) => {
    const rep = db().reports.find((r) => r.report_id === report_id)
    if (!rep) throw new JobError('This report no longer exists.')
    if (rep.status === 'resolved') throw new JobError('This report has already been resolved.')
    const gone = crewOf(report_id).find((a) => a.worker_id === worker_id)
    if (!gone) throw new JobError('That worker is no longer on this job. Nothing was changed.')
    if (gone.resolved_at) throw new JobError('That worker has already finished their part, so it stays on record.')
    const now = new Date().toISOString()
    const left = crewOf(report_id).filter((a) => a !== gone)
    const allDone = left.length > 0 && left.every((a) => a.resolved_at)
    const note = (user_id: string, message: string): Notification => ({ notif_id: newId(), user_id, alert_id: null, report_id, message, is_read: false, sent_at: now })
    commit((d) => ({
      assignments: d.assignments.map((a) => (a === gone ? { ...a, replaced_at: now } : a)),
      reports: d.reports.map((r) => (r.report_id === report_id ? { ...r, status: !left.length ? 'pending' : allDone ? 'resolved' : r.status } : r)),
      notifications: [note(worker_id, 'You were taken off one of your jobs.'),
        ...(allDone ? threadPeople(rep).map((u) => note(u, 'Your report was resolved. See the proof photo.')) : []), ...d.notifications],
    }))
    return delay(undefined)
  },

  deleteReport: async (report_id) => {
    const me = useSession.getState().user
    const rep = db().reports.find((r) => r.report_id === report_id)
    if (!rep) throw new JobError('This report no longer exists.')
    if (me?.role !== 'admin') {
      if (!me || rep.user_id !== me.user_id) throw new JobError('Only the person who reported this, or the LGU admin, can delete it.')
      if (rep.status !== 'pending' || db().assignments.some((a) => a.report_id === report_id)) throw new JobError('A worker is already on this report, so it can no longer be deleted. Ask the LGU if it was a mistake.')
      if (db().entries.some((e) => e.report_id === report_id && e.user_id !== me.user_id)) throw new JobError('Other people have added to this report, so it can no longer be deleted.')
    }
    commit((d) => ({
      reports: d.reports.filter((r) => r.report_id !== report_id),
      photos: d.photos.filter((p) => p.report_id !== report_id),
      entries: d.entries.filter((e) => e.report_id !== report_id),
      assignments: d.assignments.filter((a) => a.report_id !== report_id),
      notifications: d.notifications.filter((n) => n.report_id !== report_id),
      alerts: d.alerts.map((a) => (a.report_id === report_id ? { ...a, report_id: null } : a)),
    }))
    return delay(undefined, 300)
  },

  acceptReport: async (report_id) => {
    const me = useSession.getState().user
    const rep = db().reports.find((r) => r.report_id === report_id)
    if (me?.role !== 'worker') throw new JobError('Only workers can accept jobs.')
    if (!me.area_id) throw new JobError('You have no assigned area yet.')
    if (!rep) throw new JobError('This report no longer exists.')
    if (rep.status !== 'pending' || crewOf(report_id).length) throw new JobError('Another worker already accepted this job.')
    if (metersFromArea(me.area_id, rep.latitude, rep.longitude) > NEARBY_M) throw new JobError('This report is too far from your assigned area.')
    if (cityOfArea(me.area_id) !== cityOfReport(rep)) throw new JobError(OTHER_CITY)
    const now = new Date().toISOString()
    commit((d) => ({
      assignments: [...d.assignments, newAssignment(report_id, me.user_id, now)],
      reports: d.reports.map((r) => (r.report_id === report_id ? { ...r, status: 'assigned' } : r)),
      notifications: [
        { notif_id: newId(), user_id: rep.user_id, alert_id: null, report_id, message: 'A worker has been assigned to your report.', is_read: false, sent_at: now },
        ...d.notifications,
      ],
    }))
    return delay(undefined, 300)
  },

  startWork: async (report_id) => {
    requireHolder(report_id)
    commit((d) => ({ reports: d.reports.map((r) => (r.report_id === report_id && r.status === 'assigned' ? { ...r, status: 'in_progress' } : r)) }))
    return delay(undefined)
  },

  resolveReport: async (report_id, action_taken, proof_photo_url) => {
    const held = requireHolder(report_id)
    const now = new Date().toISOString()
    commit((d) => {
      const rep = d.reports.find((r) => r.report_id === report_id)!
      const assignments = d.assignments.map((a) => (a === held ? { ...a, action_taken, proof_photo_url, resolved_at: now } : a))
      // The report is resolved when everyone on the job has finished their part.
      const allDone = activeCrew(assignments.filter((a) => a.report_id === report_id)).every((a) => a.resolved_at)
      return {
        assignments,
        reports: d.reports.map((r) => (r.report_id === report_id && allDone ? { ...r, status: 'resolved' } : r)),
        notifications: allDone ? [
          ...threadPeople(rep).map((user_id): Notification => ({ notif_id: newId(), user_id, alert_id: null, report_id, message: 'Your report was resolved. See the proof photo.', is_read: false, sent_at: now })),
          ...d.notifications,
        ] : d.notifications,
      }
    })
    return delay(undefined, 500)
  },

  listNotifications: (user_id) =>
    delay(db().notifications.filter((n) => n.user_id === user_id).sort((a, b) => b.sent_at.localeCompare(a.sent_at))),
  markNotificationsRead: async (user_id) => {
    commit((d) => ({ notifications: d.notifications.map((n) => (n.user_id === user_id ? { ...n, is_read: true } : n)) }))
    return delay(undefined, 60)
  },

  listAlerts: (area_id) =>
    delay(db().alerts.filter((a) => !area_id || a.area_id === area_id).sort((a, b) => b.created_at.localeCompare(a.created_at))),

  createAlert: async (input) => {
    const alert: Alert = {
      alert_id: newId(), report_id: input.report_id ?? null, area_id: input.area_id,
      alert_type: input.alert_type, message: input.message, created_at: new Date().toISOString(),
    }
    commit((d) => ({
      alerts: [alert, ...d.alerts],
      notifications: [
        ...d.users.filter((u) => u.area_id === alert.area_id && u.role !== 'admin').map<Notification>((u) => ({
          notif_id: newId(), user_id: u.user_id, alert_id: alert.alert_id, report_id: null,
          message: alert.message, is_read: false, sent_at: alert.created_at,
        })),
        ...d.notifications,
      ],
    }))
    return delay(alert, 300)
  },

  listWorkers: async () => {
    const { users, assignments, reports } = db()
    const status = new Map(reports.map((r) => [r.report_id, r.status]))
    return delay(users.filter((u) => u.role === 'worker').map((w) => {
      const mine = assignments.filter((a) => a.worker_id === w.user_id && !a.replaced_at)
      const resolved = mine.filter((a) => a.resolved_at || status.get(a.report_id) === 'resolved').length
      return { ...w, area: areaOf(w.area_id), open: mine.length - resolved, resolved }
    }))
  },

  listUsers: async () =>
    delay(db().users.map((u) => ({ ...u, area: areaOf(u.area_id) }))),

  listPayroll: async (f = {}) => {
    const { users, payroll } = db()
    return delay(payroll
      .filter((p) => !f.worker_id || p.worker_id === f.worker_id)
      .map((p) => ({ ...p, worker: users.find((u) => u.user_id === p.worker_id)! })))
  },

  processPayroll: async (admin_id, pay_period, method, items) => {
    if (!items.length) throw new Error('Choose at least one worker to pay.')
    for (const i of items) {
      if (!i.ref.trim()) throw new Error('A reference number is required to mark payroll as paid.')
      if (netPay(i.days_worked, i.daily_rate, i.deductions) < 0) throw new Error('Deductions cannot be more than the pay.')
    }
    const now = new Date().toISOString()
    const byId = new Map(items.map((i) => [i.payroll_id, i]))
    let n = 0
    commit((d) => ({
      payroll: d.payroll.map<Payroll>((p) => {
        const i = byId.get(p.payroll_id)
        if (!i || p.pay_period !== pay_period || p.status === 'paid') return p
        n++
        return { ...p, admin_id, status: 'paid', paid_at: now, pay_method: method, pay_ref: i.ref.trim(), received_at: null, dispute_note: null,
          days_worked: i.days_worked, daily_rate: i.daily_rate, deductions: i.deductions, amount: netPay(i.days_worked, i.daily_rate, i.deductions) }
      }),
    }))
    return delay(n, 900)
  },

  respondToPayment: async (payroll_id, answer) => {
    commit((d) => ({
      payroll: d.payroll.map<Payroll>((p) => {
        if (p.payroll_id !== payroll_id || p.status !== 'paid') return p
        return answer.received
          ? { ...p, received_at: new Date().toISOString(), dispute_note: null }
          : { ...p, received_at: null, dispute_note: answer.note.trim() }
      }),
    }))
    return delay(undefined, 300)
  },

  openPayPeriod: async (admin_id, pay_period) => {
    if (!isValidPeriod(pay_period)) throw new Error('Use a period like "Dec 1–15, 2026" or "Dec 16–31, 2026".')
    let n = 0
    commit((d) => {
      const workers = d.users.filter((u) => u.role === 'worker')
      const rows = workers.filter((w) => !d.payroll.some((p) => p.worker_id === w.user_id && p.pay_period === pay_period)).map<Payroll>((w) => {
        const last = d.payroll.filter((p) => p.worker_id === w.user_id).sort((a, b) => periodStart(b.pay_period) - periodStart(a.pay_period))[0]
        const days_worked = 15, daily_rate = last?.daily_rate ?? 540
        return { payroll_id: newId(), worker_id: w.user_id, admin_id, amount: netPay(days_worked, daily_rate, 0), pay_period, status: 'pending', paid_at: null,
          days_worked, daily_rate, deductions: 0, pay_method: null, pay_ref: null, received_at: null, dispute_note: null }
      })
      n = rows.length
      return { payroll: [...d.payroll, ...rows] }
    })
    return delay(n, 400)
  },

  resetDemo: async () => { db().reset(); return delay(undefined, 200) },
}
