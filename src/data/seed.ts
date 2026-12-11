import type { Alert, Area, AppUser, HazardCategory, Assignment, Notification, Payroll, Report, ReportEntry, ReportPhoto, ReportStatus } from '@/types'
import { AREAS, AREA_IDS } from '@/data/areas'
import { CATEGORIES } from '@/data/categories'
import { DEMO_ACCOUNTS } from '@/data/accounts'
import { placeholderPhoto } from '@/lib/placeholderPhoto'
import { HAZARD_PHOTOS } from '@/data/hazardPhotos'
import { radiusForCount, tierForCount } from '@/lib/cluster'

export interface Db {
  areas: Area[]
  categories: HazardCategory[]
  users: AppUser[]
  reports: Report[]
  entries: ReportEntry[]
  photos: ReportPhoto[]
  assignments: Assignment[]
  alerts: Alert[]
  notifications: Notification[]
  payroll: Payroll[]
}

// Deterministic PRNG so every fresh demo looks identical.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}
const uid = (prefix: number | string, n: number) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const A = AREA_IDS
const MORE_CITIZENS: [string, string][] = [
  ['Ramon Villanueva', A.pupVMapa], ['Grace Mendoza', A.purezaMagsaysay], ['Paolo Aquino', A.auroraTeresa],
  ['Teresita Bautista', A.oldStaMesa], ['Kristine Navarro', A.pupVMapa], ['Eduardo Castillo', A.purezaMagsaysay],
  ['Jasmine Ocampo', A.auroraTeresa], ['Mark Gonzales', A.oldStaMesa], ['Lourdes Pascual', A.pupVMapa],
]
const WORKERS: [string, string][] = [
  ['Rey Manalo', A.pupVMapa], ['Nestor Aguilar', A.purezaMagsaysay], ['Berto Salvador', A.purezaMagsaysay],
  ['Alma Dizon', A.auroraTeresa], ['Carlo Tolentino', A.auroraTeresa],
  // Demo workers for the other Metro Manila zones (fake names)
  ['Dante Rivera', A.maybunga], ['Elena Cruz', A.cubao], ['Fidel Ramos Jr.', A.concepcion],
  ['Gina Lacson', A.poblacion], ['Hector Valdez', A.bgc],
]
// One demo citizen per extra zone, so every zone has someone to report and to merge with.
const ZONE_CITIZENS: [string, string][] = [
  ['Isabel Tan', A.maybunga], ['Jose Mercado', A.rosario], ['Karla Lim', A.cubao], ['Luis Ortega', A.diliman],
  ['Mila Sison', A.concepcion], ['Noel Reyes', A.riverbanks], ['Olga Perez', A.poblacion], ['Pia Garcia', A.guadalupe],
  ['Quino Abad', A.bgc], ['Rita Soriano', A.pateros],
  ['Sandy Uy', A.maybunga], ['Tomas Vega', A.cubao], ['Uma Co', A.concepcion], ['Vic Ang', A.poblacion],
]

const slug = (n: string) => n.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')

// Report text per category: [description, action taken]. Mixed English and Filipino.
const TEXT: Record<string, [string[], string[]]> = {
  drainage: [
    ['Barado ang kanal sa tapat ng sari-sari store, umaapaw na kapag umuulan.', 'Clogged canal beside the elementary school, water stays on the road after rain.', 'Puno ng plastic at dahon ang drainage, mabaho na rin.'],
    ['Nahukay at nalinis ang kanal, inalis ang putik at basura.', 'Cleared the canal with a vac truck and bagged the debris for collection.'],
  ],
  grass: [
    ['Matataas na damo sa bakanteng lote, pugad na ng lamok at daga.', 'Overgrown grass is blocking the sidewalk near the covered court.'],
    ['Ginapas ang damo at inalis ang pinagputulan.', 'Mowed the lot and hauled away the cuttings.'],
  ],
  dumping: [
    ['May tambak ng basura sa kanto, hindi nakokolekta nang ilang araw.', 'Someone dumped construction debris along the creek.'],
    ['Nahakot ang basura at nilagyan ng babala laban sa pagtatapon.', 'Hauled the waste to the transfer station and posted a no-dumping sign.'],
  ],
  flooding: [
    ['Baha na hanggang tuhod sa kalsada, hindi madaanan ng jeep.', 'Water is not draining after last night’s rain; two houses affected.'],
    ['Na-pump out ang tubig at nalinis ang bara sa daluyan.', 'Pumped out the standing water and cleared the inlet.'],
  ],
  tree: [
    ['Nakabuwal na sanga ng puno sa kalsada pagkatapos ng hangin.', 'Leaning tree beside the electric post, looks like it could fall.'],
    ['Pinutol at inalis ang sanga, nakatabi na ang kalsada.', 'Cut and cleared the branch, road is open again.'],
  ],
  streetlight: [
    ['Patay ang ilaw sa poste, madilim na sa eskinita tuwing gabi.', 'Streetlight flickers and goes out; the corner is unsafe at night.'],
    ['Pinalitan ang bumbilya at inayos ang wiring.', 'Replaced the lamp and tested the circuit.'],
  ],
  manhole: [
    ['Walang takip ang manhole sa gitna ng kalsada, delikado sa motor.', 'Manhole cover is cracked and sunk below road level.'],
    ['Nilagyan ng bagong takip at tinakpan ang butas.', 'Installed a replacement cover and marked the spot.'],
  ],
  road: [
    ['May malaking butas sa kalsada, delikado sa motor at tricycle.', 'Pothole in the middle of the lane keeps getting bigger after every rain.'],
    ['Tinambakan at pinatag ang butas, nilagyan ng bagong aspalto.', 'Filled and patched the pothole with asphalt mix.'],
  ],
  poles: [
    ['Nakahilig na poste at nakalaylay ang mga kable sa tapat ng eskuwelahan.', 'Utility pole is leaning and the cables hang low over the sidewalk.'],
    ['Na-secure ang poste at nilagyan ng harang, naabisuhan ang kompanya ng kuryente.', 'Cordoned off the area and escalated to the power utility for pole repair.'],
  ],
  burning: [
    ['Nagsusunog ng basura sa likod ng palengke, makapal ang usok.', 'Residents are burning trash near the houses again.'],
    ['Pinatay ang apoy at kinausap ang mga residente, inilipat ang basura sa koleksyon.', 'Put out the fire and arranged a pickup for the pile.'],
  ],
}

export function buildSeed(now = Date.now()): Db {
  const rand = rng(2026)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]
  const day = 86_400_000

  // ----- users
  const users: AppUser[] = DEMO_ACCOUNTS.map(({ password: _p, blurb: _b, ...u }) => u)
  MORE_CITIZENS.forEach(([name, area], i) =>
    users.push({ user_id: uid(4, i + 1), area_id: area, full_name: name, email: `${slug(name)}@sigaw.demo`, role: 'citizen' }))
  ZONE_CITIZENS.forEach(([name, area], i) =>
    users.push({ user_id: uid(4, MORE_CITIZENS.length + i + 1), area_id: area, full_name: name, email: `${slug(name)}@sigaw.demo`, role: 'citizen' }))
  WORKERS.forEach(([name, area], i) =>
    users.push({ user_id: uid(5, i + 1), area_id: area, full_name: name, email: `${slug(name)}@sigaw.demo`, role: 'worker' }))
  users.push({ user_id: uid(6, 1), area_id: null, full_name: 'Ben Ocampo', email: 'ben.ocampo@sigaw.demo', role: 'admin' })

  const citizens = users.filter((u) => u.role === 'citizen')
  const workers = users.filter((u) => u.role === 'worker')
  const admins = users.filter((u) => u.role === 'admin')
  const demoCitizen = users.find((u) => u.email === 'citizen@sigaw.demo')!
  const demoWorker = users.find((u) => u.email === 'worker@sigaw.demo')!

  // ----- reports: 45 over five weeks. Status mix tuned so dashboards look alive.
  const statuses: ReportStatus[] = [
    ...Array(20).fill('resolved'), ...Array(6).fill('in_progress'),
    ...Array(8).fill('assigned'), ...Array(11).fill('pending'),
  ]
  const reports: Report[] = []
  const photos: ReportPhoto[] = []
  const assignments: Assignment[] = []
  const notifications: Notification[] = []

  statuses.forEach((status, i) => {
    // About 60% of the demo reports stay in Sta. Mesa; the rest spread over the other Metro Manila zones.
    const area = i % 5 < 3 ? AREAS[i % 4] : AREAS[4 + (i % (AREAS.length - 4))]
    const cat = CATEGORIES[Math.floor(rand() * CATEGORIES.length)]
    const [s, w, n, e] = area.bounds
    const age = status === 'resolved' ? 3 + rand() * 32 : status === 'pending' ? rand() * 9 : 1 + rand() * 18
    const local = citizens.filter((c) => c.area_id === area.area_id)
    const citizen = i < 4 ? demoCitizen : pick(local.length ? local : citizens)
    const report_id = uid(7, i + 1)
    const description = pick(TEXT[cat.slug][0])
    const created = now - age * day
    reports.push({
      report_id, user_id: citizen.user_id, category_id: cat.category_id, area_id: area.area_id,
      description,
      latitude: +(s + 0.0008 + rand() * (n - s - 0.0016)).toFixed(6),
      longitude: +(w + 0.0008 + rand() * (e - w - 0.0016)).toFixed(6),
      status, created_at: new Date(created).toISOString(),
      report_count: 1, severity_tier: 1, impact_radius_m: radiusForCount(1),
    })
    const real = HAZARD_PHOTOS[cat.slug]
    const nPhotos = real ? Math.min(real.length, 1 + Math.floor(rand() * 2)) : 1 + Math.floor(rand() * 3)
    for (let p = 0; p < nPhotos; p++) {
      const url = real ? real[(i + p) % real.length] : placeholderPhoto(cat.category_id, i + p)
      photos.push({ photo_id: uid(8, photos.length + 1), report_id, entry_id: null, image_url: url, uploaded_at: new Date(created).toISOString() })
    }
    if (status !== 'pending') {
      const local = workers.filter((x) => x.area_id === area.area_id)
      const sameCity = workers.filter((x) => AREAS.find((a) => a.area_id === x.area_id)?.city_muni === area.city_muni)
      const worker = i % 3 === 0 && area.area_id === demoWorker.area_id ? demoWorker : pick(local.length ? local : sameCity)
      const assigned = created + (2 + rand() * 20) * 3_600_000
      const done = status === 'resolved'
      const resolved = assigned + (3 + rand() * 40) * 3_600_000
      assignments.push({
        assignment_id: uid(9, assignments.length + 1), report_id, worker_id: worker.user_id,
        assigned_at: new Date(assigned).toISOString(),
        action_taken: done ? pick(TEXT[cat.slug][1]) : status === 'in_progress' ? 'On site, clearing started.' : null,
        proof_photo_url: done ? placeholderPhoto(cat.category_id, i, 'proof') : null,
        resolved_at: done ? new Date(Math.min(resolved, now - 3_600_000)).toISOString() : null,
        replaced_at: null,
      })
      if (done && citizen.user_id === demoCitizen.user_id) {
        notifications.push({
          notif_id: uid(3, notifications.length + 1), user_id: citizen.user_id, alert_id: null, report_id,
          message: 'Your report was resolved. See the proof photo.', is_read: rand() > 0.5,
          sent_at: new Date(Math.min(resolved, now - 3_600_000)).toISOString(),
        })
      }
    }
  })

  // ----- duplicate threads: a few open reports already carry follow-ups from neighbors
  const entries: ReportEntry[] = []
  reports.filter((r) => r.status !== 'resolved').slice(0, 9).forEach((r, k) => {
    const cat = CATEGORIES.find((c) => c.category_id === r.category_id)!
    const extra = 1 + (k % 4)
    for (let j = 0; j < extra; j++) {
      const others = citizens.filter((c) => c.user_id !== r.user_id)
      const sameArea = others.filter((c) => c.area_id === r.area_id)
      const author = pick(sameArea.length ? sameArea : others)
      const at = new Date(Math.min(now - 60_000, new Date(r.created_at).getTime() + (j + 1) * 5 * 3_600_000)).toISOString()
      const entry_id = uid('a', entries.length + 1)
      const real = HAZARD_PHOTOS[cat.slug]
      entries.push({
        entry_id, report_id: r.report_id, user_id: author.user_id, description: pick(TEXT[cat.slug][0]), created_at: at,
      })
      photos.push({
        photo_id: uid(8, photos.length + 1), report_id: r.report_id, entry_id,
        image_url: real ? real[(k + j + 1) % real.length] : placeholderPhoto(cat.category_id, k + j + 20), uploaded_at: at,
      })
    }
    r.report_count = 1 + extra
    r.severity_tier = tierForCount(r.report_count)
    r.impact_radius_m = radiusForCount(r.report_count)
  })

  // ----- alerts, fanned out to everyone in the area except admins (same as the SQL trigger)
  const alertDefs: [string, Alert['alert_type'], string, number][] = [
    [A.oldStaMesa, 'disaster', 'Flood warning: heavy rain expected tonight. Move valuables up and avoid low streets.', 1],
    [A.pupVMapa, 'hazard', 'Road partly closed on V. Mapa while crews clear a fallen tree. Use Magsaysay Blvd.', 2],
    [A.purezaMagsaysay, 'advisory', 'Drainage declogging along Pureza this week. Please keep canals free of trash.', 4],
    [A.auroraTeresa, 'announcement', 'Barangay clean-up drive this Saturday, 7 AM. Gloves and sacks provided.', 6],
    [A.oldStaMesa, 'advisory', 'Garbage collection moved to the afternoon on Monday.', 9],
  ]
  const alerts: Alert[] = alertDefs.map(([area_id, alert_type, message, ago], i) => ({
    alert_id: uid(2, i + 1), report_id: null, area_id, alert_type, message,
    created_at: new Date(now - ago * day).toISOString(),
  }))
  alerts.forEach((a) => {
    users.filter((u) => u.area_id === a.area_id && u.role !== 'admin').forEach((u) =>
      notifications.push({
        notif_id: uid(3, notifications.length + 1), user_id: u.user_id, alert_id: a.alert_id, report_id: null,
        message: a.message, is_read: rand() > 0.6, sent_at: a.created_at,
      }))
  })

  // ----- payroll: three periods per worker; the latest period is still pending
  const payroll: Payroll[] = []
  const periods = ['Oct 16–31, 2026', 'Nov 1–15, 2026', 'Nov 16–30, 2026']
  const rate = (i: number) => 520 + ((i * 3) % 5) * 20
  const methods = ['gcash', 'bank', 'cash'] as const
  workers.forEach((wk, wi) => {
    periods.forEach((pay_period, k) => {
      const paid = k < periods.length - 1
      const days_worked = 15, daily_rate = rate(wi), deductions = wi % 4 === 0 ? 200 : 0
      const paid_at = paid ? new Date(now - (periods.length - 1 - k) * 15 * day - 2 * day).toISOString() : null
      payroll.push({
        payroll_id: uid(1, payroll.length + 1), worker_id: wk.user_id, admin_id: admins[0].user_id,
        amount: days_worked * daily_rate - deductions, pay_period, status: paid ? 'paid' : 'pending', paid_at,
        days_worked, daily_rate, deductions,
        pay_method: paid ? methods[k % 3] : null, pay_ref: paid ? `${['GC', 'BK', 'CV'][k % 3]}-${20261000 + k * 15}-${String(wi + 1).padStart(3, '0')}` : null,
        // Older periods are confirmed by the worker; the most recently paid one is still waiting on a few of them.
        received_at: paid && (k === 0 || wi % 3 !== 0) ? new Date(Date.parse(paid_at!) + day).toISOString() : null,
        dispute_note: null,
      })
    })
  })

  const areasOut: Area[] = AREAS.map(({ bounds: _b, ...a }) => a)
  const categoriesOut: HazardCategory[] = CATEGORIES.map(({ slug: _s, color: _c, ...c }) => c)
  return { areas: areasOut, categories: categoriesOut, users, reports, entries, photos, assignments, alerts, notifications, payroll }
}
