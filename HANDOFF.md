# SIGAW: handoff

Where the project stands and what to do next. Read `CONTEXT.md` first for the overview, stack and rules.

## Current state (as of 2026-12-12)

`main` is deployable and builds cleanly (`npm run build`, `npx tsc -b`, `npm run lint` all pass with no warnings).

**Database migrations: run `supabase/migrations/012_qa_hardening.sql` in the Supabase SQL Editor** (after 011, once the matching app version is published). Until it is run, the app falls back to the old report flow and the old, looser security rules. 012 does the following:

- Workers can only start work on a report from the browser, never edit its details or mark it resolved without proof.
- Reports are filed only through `submit_report()`, which now stores the photos in the same transaction. A failed upload leaves no report behind.
- Photos can be added by the admin only, notifications can only be marked read, and uploads must go to the person's own folder as JPEG, PNG or WebP up to 5 MB.
- People who joined a thread with a follow-up are told when it is assigned and resolved.
- The LGU can take a stuck worker off a job (`remove_report_worker`).

`supabase/schema.sql` already includes all of this for a fresh project.

### Working

- **Citizen:** dashboard, report wizard (photos and pin), hazard map, my reports, report detail, notifications.
- **Worker:** queue, report work screen with proof upload, history, payroll.
- **Admin:** overview with charts, reports, map, alerts composer, payroll run, workers, users, areas and categories.
- **Landing page** at `/` with the interactive hero, scroll-pinned story, alerts demo, proof slider, LGU section and one-click demo sign-in.
- **Backend:** Supabase auth, database and realtime, with an automatic offline fallback to demo data.

### Simulated (do not present as real)

SMS and email delivery, payment processing (mock receipt), GPS fallback.

## Before the presentation: checklist

- [ ] Open the **deployed** site on the machine and projector you will use. Click through all three demo roles.
- [ ] Confirm the Supabase project is awake and seeded (`npm run seed` if the data looks empty). Never share the service role key in chat or commits.
- [ ] Check the offline fallback: turn off Wi-Fi, reload, and confirm the demo still works. Use the demo reset in admin settings if data looks messy.
- [ ] Walk the story once in order: landing hero pin → sign in as citizen and file a report → admin assigns → worker uploads proof → citizen sees resolved.
- [ ] Test the landing page on a phone, since judges may open the link on one.
- [ ] Decide who presents which role.

## Known gaps and decisions needed

1. **Photo rights.** The hazard photos in `public/hazards/` have no recorded sources. Find where each came from and credit it, or replace them, before the site is shared outside the class.
2. **Landing photo credits.** The landing page credits its Wikimedia Commons photos in the footer. The hazard photos in `public/hazards/` are team placeholders, and the footer says so.
3. **LGU interest form is local only.** It saves to the visitor's browser (`localStorage`, key `sigaw.lgu-interest.v1`) and says so on screen. To make it real, add a Supabase table (and row-level security that allows inserts only) and write to it, or point it at a group email.
4. **Schema approval.** The `notification` table changes (nullable `report_id` and `message`, nullable `alert_id`) were never approved. Confirm with the adviser or revert in `supabase/schema.sql`.
5. **Landing page copy** is written by us, in English with a Filipino tagline. Have someone proofread it, and tell the group if you want more Filipino.
6. **Screenshots** of the app are no longer on the landing page. If you want real ones back, capture them from the running app and remove any "Connected to Supabase" text from the sidebar first.
7. **Payroll days and deductions** start at a full 15-day period at the worker's latest rate. The LGU edits both when it pays; there is no attendance data behind them yet.
8. **Writes never fall back to demo data.** If the server does not answer, a write fails with a message instead of being saved only on that device. Reads still fall back.

## Ideas not built yet

- Real Leaflet map tiles in the landing hero (the hero uses an authored SVG so it works offline).
- English/Filipino toggle.
- Live demo-data counters beyond the table in the Accountability section.
- A one-page PDF summary for judges and partners.

## How to work on it

- Branch off `main`, keep commits small, and run `npm run build` and `npm run lint` before pushing.
- New data access goes through `src/api` (add it to both `supabase.ts` and `mock.ts`, and to the types in `types.ts`).
- Use the existing color tokens and `StatusBadge`. Do not introduce new colors or fonts without discussing it.
- Keep the demo reliable. Demo reliability beats feature breadth.
- Landing page changes: keep claims honest (see ground rules in `CONTEXT.md`), test at about 390px, 820px and 1440px, and check with reduced motion on.

## Who to ask

Add names and roles for your group here:

- Landing page and design: ______
- Supabase and backend: ______
- Presentation lead: ______
