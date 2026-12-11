import type { Alert, Assignment, Notification, Payroll, Report, ReportEntry, ReportPhoto } from '@/types'
import type { Api, ReportView } from '@/api/types'
import { useMockDb } from '@/store/mockDb'
import { routeToArea } from '@/data/areas'
import { haversineMeters, MERGE_RADIUS_M, mainPhotosFirst, maxTier, radiusForCount, tierForCount } from '@/lib/cluster'
import { metersFromArea, NEARBY_M } from '@/lib/nearby'
import { periodStart } from '@/lib/payPeriod'
import { useSession } from '@/store/session'

const delay = <T,>(v: T, ms = 140) => new Promise<T>((r) => setTimeout(() => r(v), ms))
const db = () => useMockDb.getState()
const commit = db().commit
let counter = 0
const newId = () => `${Date.now().toString(16)}-${(counter++).toString(16)}-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`
const areaOf = (id: string | null) => db().areas.find((a) => a.area_id === id) ?? null

function view(r: Report): ReportView {
  const { users, photos, assignments, entries } = db()
  const asg = assignments.filter((a) => a.report_id === r.report_id).sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))[0]
  const area = areaOf(r.area_id)
  const own = photos.filter((p) => p.report_id === r.report_id).sort(mainPhotosFirst)
  return {
    ...r,
    category: db().categories.find((c) => c.category_id === r.category_id)!,
    area,
    reporter: users.find((u) => u.user_id === r.user_id)!,
    photos: own,
    entries: entries.filter((e) => e.report_id === r.report_id).sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ ...e, reporter: users.find((u) => u.user_id === e.user_id)!, photos: own.filter((p) => p.entry_id === e.entry_id) })),
    assignment: asg ? { ...asg, worker: users.find((u) => u.user_id === asg.worker_id)! } : null,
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
      ? new Set(assignments.filter((a) => a.worker_id === f.worker_id).map((a) => a.report_id))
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

  assignWorker: async (report_id, worker_id) => {
    const now = new Date().toISOString()
    const asg: Assignment = {
      assignment_id: newId(), report_id, worker_id, assigned_at: now,
      action_taken: null, proof_photo_url: null, resolved_at: null,
    }
    commit((d) => {
      const rep = d.reports.find((r) => r.report_id === report_id)!
      const notes: Notification[] = [
        { notif_id: newId(), user_id: rep.user_id, alert_id: null, report_id, message: 'A worker has been assigned to your report.', is_read: false, sent_at: now },
        { notif_id: newId(), user_id: worker_id, alert_id: null, report_id, message: 'You have a new assignment.', is_read: false, sent_at: now },
      ]
      return {
        assignments: [...d.assignments, asg],
        reports: d.reports.map((r) => (r.report_id === report_id && r.status === 'pending' ? { ...r, status: 'assigned' } : r)),
        notifications: [...notes, ...d.notifications],
      }
    })
    return delay(undefined)
  },

  acceptReport: async (report_id) => {
    const me = useSession.getState().user
    const rep = db().reports.find((r) => r.report_id === report_id)
    if (me?.role !== 'worker') throw new Error('Only workers can accept jobs.')
    if (!rep) throw new Error('This report no longer exists.')
    if (rep.status !== 'pending') throw new Error('Another worker already accepted this job.')
    if (metersFromArea(me.area_id, rep.latitude, rep.longitude) > NEARBY_M) throw new Error('This report is too far from your assigned area.')
    const now = new Date().toISOString()
    commit((d) => ({
      assignments: [...d.assignments, { assignment_id: newId(), report_id, worker_id: me.user_id, assigned_at: now, action_taken: null, proof_photo_url: null, resolved_at: null }],
      reports: d.reports.map((r) => (r.report_id === report_id ? { ...r, status: 'assigned' } : r)),
      notifications: [
        { notif_id: newId(), user_id: rep.user_id, alert_id: null, report_id, message: 'A worker has been assigned to your report.', is_read: false, sent_at: now },
        ...d.notifications,
      ],
    }))
    return delay(undefined, 300)
  },

  startWork: async (report_id) => {
    commit((d) => ({ reports: d.reports.map((r) => (r.report_id === report_id ? { ...r, status: 'in_progress' } : r)) }))
    return delay(undefined)
  },

  resolveReport: async (report_id, action_taken, proof_photo_url) => {
    const now = new Date().toISOString()
    commit((d) => {
      const rep = d.reports.find((r) => r.report_id === report_id)!
      const latest = d.assignments.filter((a) => a.report_id === report_id).sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))[0]
      return {
        assignments: d.assignments.map((a) => (a === latest ? { ...a, action_taken, proof_photo_url, resolved_at: now } : a)),
        reports: d.reports.map((r) => (r.report_id === report_id ? { ...r, status: 'resolved' } : r)),
        notifications: [
          { notif_id: newId(), user_id: rep.user_id, alert_id: null, report_id, message: 'Your report was resolved. See the proof photo.', is_read: false, sent_at: now },
          ...d.notifications,
        ],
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
      const mine = assignments.filter((a) => a.worker_id === w.user_id)
      const resolved = mine.filter((a) => status.get(a.report_id) === 'resolved').length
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

  processPayroll: async (admin_id, pay_period) => {
    const now = new Date().toISOString()
    let n = 0
    commit((d) => ({
      payroll: d.payroll.map<Payroll>((p) => {
        if (p.pay_period !== pay_period || p.status === 'paid') return p
        n++
        return { ...p, admin_id, status: 'paid', paid_at: now }
      }),
    }))
    return delay(n, 900)
  },

  openPayPeriod: async (admin_id, pay_period) => {
    let n = 0
    commit((d) => {
      const workers = d.users.filter((u) => u.role === 'worker')
      const rows = workers.filter((w) => !d.payroll.some((p) => p.worker_id === w.user_id && p.pay_period === pay_period)).map<Payroll>((w) => {
        const last = d.payroll.filter((p) => p.worker_id === w.user_id).sort((a, b) => periodStart(b.pay_period) - periodStart(a.pay_period))[0]
        return { payroll_id: newId(), worker_id: w.user_id, admin_id, amount: last?.amount ?? 8000, pay_period, status: 'pending', paid_at: null }
      })
      n = rows.length
      return { payroll: [...d.payroll, ...rows] }
    })
    return delay(n, 400)
  },

  resetDemo: async () => { db().reset(); return delay(undefined, 200) },
}
