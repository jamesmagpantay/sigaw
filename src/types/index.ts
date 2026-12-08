// Types mirror the README ERD (see supabase/schema.sql for the noted deviations).
export type Role = 'citizen' | 'worker' | 'admin'
export type ReportStatus = 'pending' | 'assigned' | 'in_progress' | 'resolved'
export type AlertType = 'disaster' | 'hazard' | 'advisory' | 'announcement'
export type PayrollStatus = 'pending' | 'paid'

export interface Area { area_id: string; area_name: string; city_muni: string; lgu_name: string }
export interface HazardCategory { category_id: string; name: string; description: string | null }
export interface AppUser { user_id: string; area_id: string | null; full_name: string; email: string; role: Role }

export interface Report {
  report_id: string; user_id: string; category_id: string; area_id: string | null
  description: string; latitude: number; longitude: number
  status: ReportStatus; created_at: string
}
export interface ReportPhoto { photo_id: string; report_id: string; image_url: string; uploaded_at: string }
export interface Assignment {
  assignment_id: string; report_id: string; worker_id: string; assigned_at: string
  action_taken: string | null; proof_photo_url: string | null; resolved_at: string | null
}
export interface Alert {
  alert_id: string; report_id: string | null; area_id: string
  alert_type: AlertType; message: string; created_at: string
}
export interface Notification {
  notif_id: string; user_id: string; alert_id: string | null; report_id: string | null
  message: string | null; is_read: boolean; sent_at: string
}
export interface Payroll {
  payroll_id: string; worker_id: string; admin_id: string
  amount: number; pay_period: string; status: PayrollStatus; paid_at: string | null
}
