import {
  LayoutDashboard, FilePlus2, Map, ClipboardList, Bell, ListChecks, History, Wallet,
  Users, Megaphone, HardHat, Settings2, type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/types'

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export const NAV: Record<Role, NavItem[]> = {
  citizen: [
    { to: '/citizen', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/citizen/report/new', label: 'Report a hazard', icon: FilePlus2 },
    { to: '/citizen/map', label: 'Hazard map', icon: Map },
    { to: '/citizen/reports', label: 'My reports', icon: ClipboardList },
    { to: '/citizen/notifications', label: 'Notifications', icon: Bell },
  ],
  worker: [
    { to: '/worker', label: 'My queue', icon: ListChecks, end: true },
    { to: '/worker/history', label: 'Work history', icon: History },
    { to: '/worker/payroll', label: 'Payroll', icon: Wallet },
    { to: '/worker/notifications', label: 'Notifications', icon: Bell },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/reports', label: 'Reports', icon: ClipboardList },
    { to: '/admin/map', label: 'Hazard map', icon: Map },
    { to: '/admin/workers', label: 'Workers', icon: HardHat },
    { to: '/admin/alerts', label: 'Alerts', icon: Megaphone },
    { to: '/admin/payroll', label: 'Payroll', icon: Wallet },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/settings', label: 'Areas and categories', icon: Settings2 },
  ],
}
