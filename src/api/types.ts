import type {
  Alert, Area, AppUser, Assignment, HazardCategory, Notification, Payroll, PayMethod, Report, ReportEntry, ReportPhoto, ReportStatus,
} from '@/types'

/** A follow-up report in a thread, with its photos. */
export interface ThreadEntry extends ReportEntry { photos: ReportPhoto[] }

/** A report joined with everything a screen needs. */
export interface ReportView extends Omit<Report, 'user_id'> {
  /** Who filed it. Null when the viewer may not know (other people's reports). */
  user_id: string | null
  category: HazardCategory
  area: Area | null
  /** Only known to the LGU admin and to the reporter. */
  reporter: AppUser | null
  /** Every photo on the thread, the original report's first. */
  photos: ReportPhoto[]
  /** Follow-up reports merged into this thread, oldest first. */
  entries: ThreadEntry[]
  /** The assignment this viewer sees first: their own if they are on the job, else the one still being worked (or the last finished). Never one that was replaced. */
  assignment: (Assignment & { worker: AppUser }) | null
  /** Everyone on the job, oldest first. Never includes workers who were taken off. */
  assignments: (Assignment & { worker: AppUser })[]
}

/** Reports inside a map viewport. `bbox` is [west, south, east, north] in degrees. */
export interface ViewportQuery {
  bbox: [number, number, number, number]
  zoom: number
  status?: ReportStatus[]
  areaId?: string
}

export interface NewReport {
  user_id: string
  category_id: string
  description: string
  latitude: number
  longitude: number
  photos: string[]
}

/** `merged` is true when the report joined an existing open report within 50 m instead of creating a new pin. */
export interface SubmitResult { report: ReportView; merged: boolean }

export interface NewAlert {
  area_id: string
  alert_type: Alert['alert_type']
  message: string
  report_id?: string | null
}

/** One worker's payment: the breakdown as the LGU confirms it, and the reference number of that payment. */
export interface PayItem { payroll_id: string; days_worked: number; daily_rate: number; deductions: number; ref: string }

export interface WorkerView extends AppUser { area: Area | null; open: number; resolved: number }
export interface PayrollView extends Payroll { worker: AppUser }

export interface Api {
  listAreas(): Promise<Area[]>
  listCategories(): Promise<HazardCategory[]>
  saveCategory(input: { category_id?: string; name: string; description: string }): Promise<HazardCategory>
  /** Rejects with a readable message when reports still use the category. */
  deleteCategory(category_id: string): Promise<void>
  updateArea(area_id: string, patch: { area_name: string; lgu_name: string }): Promise<void>
  listReports(filter?: { status?: ReportStatus; area_id?: string; user_id?: string; worker_id?: string }): Promise<ReportView[]>
  /** Only the reports inside the map's visible bounds (lazy loading for the map screens). */
  listReportsInViewport(query: ViewportQuery): Promise<ReportView[]>
  getReport(id: string): Promise<ReportView | null>
  /** Merges into an open report of the same category within 50 m, otherwise creates a new one. */
  createReport(input: NewReport): Promise<SubmitResult>
  /**
   * The admin gives a report to a worker of the same city. `current` is the worker being replaced (null when nobody is on the job):
   * if that changed meanwhile the call rejects with a JobError and changes nothing.
   */
  assignWorker(report_id: string, worker_id: string, current: string | null): Promise<void>
  /**
   * The LGU takes a worker off a job (not one who has already finished). With nobody left the report goes back to pending;
   * if everyone left has finished, it is resolved.
   */
  removeWorker(report_id: string, worker_id: string): Promise<void>
  /** The admin adds another worker of the same city to a job that already has one. Only the LGU can do this. */
  addWorker(report_id: string, worker_id: string): Promise<void>
  /**
   * Deletes a report with its photos, follow-ups, assignments and notifications. The admin may delete any; a citizen only their own
   * while it is pending, unassigned and not joined by others. Rejects with a JobError that says why when it is refused.
   */
  deleteReport(report_id: string): Promise<void>
  /** The signed-in worker takes a pending report in or near their area, in the same city. Rejects with a JobError if they cannot. */
  acceptReport(report_id: string): Promise<void>
  startWork(report_id: string): Promise<void>
  resolveReport(report_id: string, action_taken: string, proof_photo_url: string): Promise<void>
  listNotifications(user_id: string): Promise<Notification[]>
  markNotificationsRead(user_id: string): Promise<void>
  listAlerts(area_id: string | null): Promise<Alert[]>
  createAlert(input: NewAlert): Promise<Alert>
  listWorkers(): Promise<WorkerView[]>
  listUsers(): Promise<(AppUser & { area: Area | null })[]>
  listPayroll(filter?: { worker_id?: string }): Promise<PayrollView[]>
  /** Marks the listed pending rows of the period paid, each with its own reference number (the proof of payment) and final breakdown. */
  processPayroll(admin_id: string, pay_period: string, method: PayMethod, items: PayItem[]): Promise<number>
  /** The worker confirms a payment arrived, or disputes it with a note. */
  respondToPayment(payroll_id: string, answer: { received: true } | { received: false; note: string }): Promise<void>
  /** Creates a pending payroll row per worker for a new period (a full period at their latest daily rate, adjusted when paid). Rejects a label that is not like "Dec 1–15, 2026". */
  openPayPeriod(admin_id: string, pay_period: string): Promise<number>
  resetDemo(): Promise<void>
}
