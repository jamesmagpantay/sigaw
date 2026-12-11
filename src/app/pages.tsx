import { lazy } from 'react'

/** Every screen loads on demand, so the first page only downloads what it shows. */
export const Landing = lazy(() => import('@/features/landing/Landing'))
export const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
export const Placeholder = lazy(() => import('@/features/PlaceholderPage'))
export const CitizenDashboard = lazy(() => import('@/features/citizen/Dashboard'))
export const ReportComposer = lazy(() => import('@/features/citizen/ReportComposer'))
export const MyReports = lazy(() => import('@/features/citizen/MyReports'))
export const ReportDetail = lazy(() => import('@/features/citizen/ReportDetail'))
export const Notifications = lazy(() => import('@/features/citizen/Notifications'))
export const WorkerMap = lazy(() => import('@/features/worker/WorkerMap'))
export const WorkerHistory = lazy(() => import('@/features/worker/History'))
export const WorkerPay = lazy(() => import('@/features/worker/Pay'))
export const AdminReports = lazy(() => import('@/features/admin/Reports'))
export const AdminOverview = lazy(() => import('@/features/admin/Overview'))
export const AdminMap = lazy(() => import('@/features/admin/AdminMap'))
export const AdminAlerts = lazy(() => import('@/features/admin/Alerts'))
export const AdminPayroll = lazy(() => import('@/features/admin/AdminPayroll'))
export const AdminWorkers = lazy(() => import('@/features/admin/Workers'))
export const AdminUsers = lazy(() => import('@/features/admin/Users'))
export const AdminSettings = lazy(() => import('@/features/admin/Settings'))

export const Fallback = () => <div className="p-8 text-ink-3" role="status">Loading…</div>
