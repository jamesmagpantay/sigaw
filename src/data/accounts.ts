import type { AppUser, Role } from '@/types'
import { AREA_IDS } from '@/data/areas'

// Demo credentials. Fake accounts only; the same emails are seeded into Supabase Auth.
export const DEMO_PASSWORD = 'Sigaw#2026'

export interface DemoAccount extends AppUser { password: string; blurb: string }

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    user_id: '00000000-0000-4000-8000-000000000001',
    area_id: AREA_IDS.oldStaMesa,
    full_name: 'Maria Santos',
    email: 'citizen@sigaw.demo',
    role: 'citizen',
    password: DEMO_PASSWORD,
    blurb: 'Report hazards in your neighborhood and follow them to resolution.',
  },
  {
    user_id: '00000000-0000-4000-8000-000000000002',
    area_id: AREA_IDS.oldStaMesa,
    full_name: 'Jun dela Cruz',
    email: 'worker@sigaw.demo',
    role: 'worker',
    password: DEMO_PASSWORD,
    blurb: 'Accept jobs near your area, update progress, upload proof.',
  },
  {
    user_id: '00000000-0000-4000-8000-000000000003',
    area_id: null, // admins see every area of the LGU
    full_name: 'Atty. Liza Reyes',
    email: 'admin@sigaw.demo',
    role: 'admin',
    password: DEMO_PASSWORD,
    blurb: 'Monitor reports, assign workers, issue alerts, run payroll.',
  },
]

export const ROLE_LABEL: Record<Role, string> = { citizen: 'Citizen', worker: 'Worker', admin: 'LGU Admin' }
export const ROLE_HOME: Record<Role, string> = { citizen: '/citizen', worker: '/worker', admin: '/admin' }
