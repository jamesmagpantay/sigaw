# SIGAW: handoff

Where the project stands and what to do next. Read `CONTEXT.md` first for the overview, stack and rules.

## Current state (as of 2026-12-08)

`main` is deployable and builds cleanly (`npm run build`). Latest work:

| Commit | What |
|---|---|
| `ff0d631` | Landing page redesign: layered hero, pinned product story, LGU section |
| `b5d696e` | First landing page at `/` |
| `0aef1f5` | QA pass: named map markers, labelled file input, image sizing, bundle split |
| `3110ccf` | Mobile and accessibility pass |
| `70cf661` | Offline fallback and demo reset |
| `4988ac3` | Admin Workers, Users, Areas and categories |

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
2. **"After" photo is a stock sample.** The proof slider and resolved phone use `public/landing/proof-after.jpg`, a clean street drain ("Rynsztok" by Panek, CC BY 3.0, via Wikimedia Commons, credited in the footer). It is from Warsaw, not the same spot as the "before" photo, and the caption says so. Swap in the group's own before/after photos of the same location when you have them (keep or remove the footer credit to match).
3. **LGU interest form is local only.** It saves to the visitor's browser (`localStorage`, key `sigaw.lgu-interest.v1`) and says so on screen. To make it real, add a Supabase table (and row-level security that allows inserts only) and write to it, or point it at a group email.
4. **Schema approval.** The `notification` table changes (nullable `report_id` and `message`, nullable `alert_id`) were never approved. Confirm with the adviser or revert in `supabase/schema.sql`.
5. **Landing page copy** is written by us, in English with a Filipino tagline. Have someone proofread it, and tell the group if you want more Filipino.
6. **Screenshots** of the app are no longer on the landing page. If you want real ones back, capture them from the running app and remove any "Connected to Supabase" text from the sidebar first.
7. **Lint:** there are several `react(only-export-components)` warnings. They are harmless and were there before the landing page work.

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
