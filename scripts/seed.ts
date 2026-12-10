// Seeds Supabase with the same demo data the offline adapter uses.
// Run: npm run seed   (needs VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env)
import { createClient } from '@supabase/supabase-js'
import { buildSeed } from '../src/data/seed'
import { AREAS } from '../src/data/areas'
import { CATEGORIES } from '../src/data/categories'
import { DEMO_PASSWORD } from '../src/data/accounts'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.')
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const ZERO = '00000000-0000-0000-0000-000000000000'
const must = <T extends { error: { message: string } | null }>(label: string, r: T) => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  return r
}
async function insert(table: string, rows: object[], size = 200) {
  for (let i = 0; i < rows.length; i += size) must(`insert ${table}`, await sb.from(table).insert(rows.slice(i, i + size)))
  console.log(`  ${table}: ${rows.length}`)
}

const db = buildSeed()

console.log('Clearing existing demo data')
for (const [t, pk] of [['payroll', 'payroll_id'], ['notification', 'notif_id'], ['alert', 'alert_id'], ['assignment', 'assignment_id'],
  ['report_photo', 'photo_id'], ['report_entry', 'entry_id'], ['report', 'report_id'], ['app_user', 'user_id'], ['hazard_category', 'category_id'], ['area', 'area_id']] as const) {
  must(`clear ${t}`, await sb.from(t).delete().neq(pk, ZERO))
}

console.log('Seeding')
await insert('area', AREAS.map(({ bounds: [s, w, n, e], ...a }) => ({
  ...a, boundary: `SRID=4326;POLYGON((${w} ${s}, ${e} ${s}, ${e} ${n}, ${w} ${n}, ${w} ${s}))`,
})))
await insert('hazard_category', CATEGORIES.map(({ slug: _s, color: _c, ...c }) => c))

// Auth users first (fixed ids so app_user rows and the offline adapter agree).
let created = 0
for (const u of db.users) {
  const { error } = await sb.auth.admin.createUser({
    id: u.user_id, email: u.email, password: DEMO_PASSWORD, email_confirm: true, user_metadata: { full_name: u.full_name },
  })
  if (error && !/already|registered|exists/i.test(error.message)) throw new Error(`auth ${u.email}: ${error.message}`)
  if (!error) created++
}
console.log(`  auth users: ${db.users.length} (${created} new)`)
await insert('app_user', db.users)
await insert('report', db.reports)
await insert('report_entry', db.entries)
await insert('report_photo', db.photos)
await insert('assignment', db.assignments)
await insert('alert', db.alerts)
// Triggers created their own notifications while inserting; replace them with the curated set.
must('clear notifications', await sb.from('notification').delete().neq('notif_id', ZERO))
await insert('notification', db.notifications)
await insert('payroll', db.payroll)

const { count } = await sb.from('report').select('*', { count: 'exact', head: true })
console.log(`Done. ${count} reports in Supabase.`)
