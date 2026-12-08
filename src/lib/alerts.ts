import { Info, Megaphone, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { AlertType } from '@/types'

export const ALERT_TYPES: AlertType[] = ['disaster', 'hazard', 'advisory', 'announcement']

export const ALERT_STYLE: Record<AlertType, { label: string; icon: LucideIcon; cls: string }> = {
  disaster: { label: 'Disaster alert', icon: TriangleAlert, cls: 'bg-danger-bg text-danger' },
  hazard: { label: 'Hazard alert', icon: TriangleAlert, cls: 'bg-signal-50 text-signal-ink' },
  advisory: { label: 'Advisory', icon: Info, cls: 'bg-st-assigned-bg text-st-assigned' },
  announcement: { label: 'Announcement', icon: Megaphone, cls: 'bg-brand-50 text-brand-700' },
}

/** One-tap starting points for the composer. */
export const ALERT_TEMPLATES: { label: string; type: AlertType; message: string }[] = [
  { label: 'Flood warning', type: 'disaster', message: 'Flood warning: heavy rain expected tonight. Move valuables up and avoid low-lying streets.' },
  { label: 'Road closure', type: 'hazard', message: 'Road partly closed while crews clear a hazard. Please use an alternate route.' },
  { label: 'Declogging', type: 'advisory', message: 'Drainage declogging in your area this week. Please keep canals free of trash.' },
  { label: 'Clean-up drive', type: 'announcement', message: 'Barangay clean-up drive this Saturday, 7 AM. Gloves and sacks provided.' },
]
