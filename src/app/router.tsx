import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet, redirect, type RouteObject } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { NAV } from '@/lib/nav'
import type { Role } from '@/types'

const Landing = lazy(() => import('@/features/landing/Landing'))
const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
const Placeholder = lazy(() => import('@/features/PlaceholderPage'))
const CitizenDashboard = lazy(() => import('@/features/citizen/Dashboard'))
const ReportComposer = lazy(() => import('@/features/citizen/ReportComposer'))
const MyReports = lazy(() => import('@/features/citizen/MyReports'))
const ReportDetail = lazy(() => import('@/features/citizen/ReportDetail'))
const Notifications = lazy(() => import('@/features/citizen/Notifications'))
const WorkerQueue = lazy(() => import('@/features/worker/Queue'))
const ReportWork = lazy(() => import('@/features/worker/ReportWork'))
const WorkerHistory = lazy(() => import('@/features/worker/History'))
const WorkerPayroll = lazy(() => import('@/features/worker/Payroll'))
const AdminReports = lazy(() => import('@/features/admin/Reports'))
const AdminOverview = lazy(() => import('@/features/admin/Overview'))
const AdminMap = lazy(() => import('@/features/admin/AdminMap'))
const AdminAlerts = lazy(() => import('@/features/admin/Alerts'))
const AdminPayroll = lazy(() => import('@/features/admin/AdminPayroll'))
const AdminWorkers = lazy(() => import('@/features/admin/Workers'))
const AdminUsers = lazy(() => import('@/features/admin/Users'))
const AdminSettings = lazy(() => import('@/features/admin/Settings'))

/** Screens built so far, keyed by path relative to the role root ('' is the index). Anything else shows the placeholder. */
const PAGES: Record<Role, Record<string, React.ReactNode>> = {
  citizen: {
    reports: <MyReports />,
    'reports/:id': <ReportDetail />,
    notifications: <Notifications />,
  },
  worker: {
    '': <WorkerQueue />,
    'reports/:id': <ReportWork />,
    history: <WorkerHistory />,
    payroll: <WorkerPayroll />,
    notifications: <Notifications base="/worker" />,
  },
  admin: { '': <AdminOverview />, reports: <AdminReports />, map: <AdminMap />, alerts: <AdminAlerts />, payroll: <AdminPayroll />, workers: <AdminWorkers />, users: <AdminUsers />, settings: <AdminSettings /> },
}

function guard(role: Role) {
  return () => {
    const { user } = useSession.getState()
    if (!user) return redirect('/login')
    if (user.role !== role) return redirect(ROLE_HOME[user.role])
    return null
  }
}

const Fallback = () => <div className="p-8 text-ink-3" role="status">Loading</div>

/** The citizen map home and the report popup share one mounted screen (report/new is its child route), so the map never reloads. */
const MAP_HOME = ['', 'report/new']
const citizenHome: RouteObject = {
  element: <CitizenDashboard />,
  children: [{ index: true }, { path: 'report/new', element: <ReportComposer /> }],
}

function roleRoute(role: Role) {
  const rels = [...new Set(['', ...NAV[role].map((n) => n.to.replace(new RegExp(`^/${role}/?`), '')), ...Object.keys(PAGES[role])])]
  return {
    path: role,
    loader: guard(role),
    element: <AppShell />,
    children: [
      ...(role === 'citizen' ? [citizenHome] : []),
      ...rels.filter((rel) => !(role === 'citizen' && MAP_HOME.includes(rel))).map((rel): RouteObject => ({
        path: rel || undefined,
        index: rel === '',
        element: PAGES[role][rel] ?? <Placeholder />,
      } as RouteObject)),
    ],
  }
}

export const createAppRouter = () => createBrowserRouter([
  {
    element: <Suspense fallback={<Fallback />}><Outlet /></Suspense>,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/login', element: <LoginPage /> },
      roleRoute('citizen'),
      roleRoute('worker'),
      roleRoute('admin'),
      {
        path: '*',
        loader: () => {
          const { user } = useSession.getState()
          return redirect(user ? ROLE_HOME[user.role] : '/login')
        },
        element: <Navigate to="/login" replace />,
      },
    ],
  },
])
