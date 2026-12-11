import { CheckCircle2, Clock, UserCheck, Wrench, type LucideIcon } from 'lucide-react'
import type { ReportStatus } from '@/types'

export const STATUS_ORDER: ReportStatus[] = ['pending', 'assigned', 'in_progress', 'resolved']

export const STATUS_META: Record<ReportStatus, { label: string; icon: LucideIcon; fg: string; bg: string; pin: string }> = {
  pending: { label: 'Pending', icon: Clock, fg: 'text-st-pending', bg: 'bg-st-pending-bg', pin: '#f59a23' },
  assigned: { label: 'Assigned', icon: UserCheck, fg: 'text-st-assigned', bg: 'bg-st-assigned-bg', pin: '#2f8fe8' },
  in_progress: { label: 'In progress', icon: Wrench, fg: 'text-st-progress', bg: 'bg-st-progress-bg', pin: '#6c5ce7' },
  resolved: { label: 'Resolved', icon: CheckCircle2, fg: 'text-st-resolved', bg: 'bg-st-resolved-bg', pin: '#2fa866' },
}
