import { Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet, redirect, type RouteObject } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { ROLE_HOME } from '@/data/accounts'
import { useSession } from '@/store/session'
import { NAV } from '@/lib/nav'
import type { Role } from '@/types'
import {
  AdminAlerts, AdminMap, AdminOverview, AdminPayroll, AdminReports, AdminSettings, AdminUsers, AdminWorkers, CitizenDashboard, Fallback, Landing,
  LoginPage, MyReports, Notifications, Placeholder, ReportComposer, ReportDetail, WorkerHistory, WorkerMap, WorkerPay,
} from '@/app/pages'

/** Screens built so far, keyed by path relative to the role root ('' is the index). Anything else shows the placeholder. */
const PAGES: Record<Role, Record<string, React.ReactNode>> = {
  citizen: {
    reports: <MyReports />,
    'reports/:id': <ReportDetail />,
    notifications: <Notifications />,
  },
  worker: {
    history: <WorkerHistory />,
    pay: <WorkerPay />,
    // Old addresses.
    record: <Navigate to="/worker/history" replace />,
    payroll: <Navigate to="/worker/pay" replace />,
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

/** Map homes stay mounted while their child routes change, so the map never reloads. */
const MAP_HOME: Partial<Record<Role, RouteObject>> = {
  citizen: { element: <CitizenDashboard />, children: [{ index: true }, { path: 'report/new', element: <ReportComposer /> }] },
  worker: { element: <WorkerMap />, children: [{ index: true }, { path: 'reports/:id' }] },
}

function roleRoute(role: Role) {
  const rels = [...new Set(['', ...NAV[role].map((n) => n.to.replace(new RegExp(`^/${role}/?`), '')), ...Object.keys(PAGES[role])])]
  const home = MAP_HOME[role]
  const taken = home?.children?.map((c) => c.path ?? '') ?? []
  return {
    path: role,
    loader: guard(role),
    element: <AppShell />,
    children: [
      ...(home ? [home] : []),
      ...rels.filter((rel) => !taken.includes(rel)).map((rel): RouteObject => ({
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
