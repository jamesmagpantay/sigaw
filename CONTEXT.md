# SIGAW: project context

Read this first. It explains what the project is, how it is built, and the rules we agreed on. For what to do next, see `HANDOFF.md`.

## What SIGAW is

**System for Incident Geotagging, Alerting and Watch.** ("Sigaw" means "shout" in Filipino.)

A community platform where citizens report environmental hazards (clogged drains, overgrown grass, open manholes) with geotagged photos, and the LGU workers responsible for that area act on them and upload proof. Admins also issue area alerts and run worker payroll digitally.

The problem: LGUs often do not know where hazards are, even though residents see them first, so crews react instead of responding. The full original brief is in `SIGAW_README.md`; the product framing lives in `PRODUCT.md`.

Demo location: **Sta. Mesa, Manila** (LGU: City of Manila), split into four demo zones. The zones are not official barangay boundaries. Built by **Group 4**. The main audience is a live presentation, desktop first.

## Roles

| Role | What they do |
|---|---|
| Citizen | Files hazard reports with photos and a pin, follows status, reads area alerts |
| Worker | Gets assigned reports, acts, uploads proof, sees payroll |
| Admin (LGU) | Monitors the map, assigns workers, sends alerts, manages users and areas, runs payroll |

Report lifecycle: `pending` → `assigned` → `in_progress` → `resolved` (with proof photo and resolution time).

## Stack

React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Zustand, React Hook Form + Zod, Leaflet (with marker clustering), Recharts, Lucide icons, Supabase (Postgres + PostGIS, Auth, Storage, Realtime). Deployed on Vercel. Package manager: npm.

## Run it

```bash
npm install
cp .env.example .env     # fill in the two VITE_SUPABASE_* values from Supabase > Settings > API
npm run dev              # http://localhost:5173
npm run build            # typecheck + production build
npm run lint
npm run seed             # seeds Supabase; needs SUPABASE_SERVICE_ROLE_KEY in .env (never commit it)
```

Without the Supabase keys the app runs entirely on built-in demo data. If the network fails during a live session, it switches to that demo data automatically. Admin settings has a demo reset.

The database schema is `supabase/schema.sql`. Run it in the Supabase SQL editor. It drops and recreates every table, so do not run it on data you want to keep.

## Demo accounts

Fake accounts only. The same emails are seeded into Supabase Auth. Password for all: `Sigaw#2026`.

- `citizen@sigaw.demo` (Maria Santos)
- `worker@sigaw.demo` (Jun dela Cruz)
- `admin@sigaw.demo` (Atty. Liza Reyes)

The login page and the landing page demo section both have one-click buttons.

## Code map

```
src/
  app/router.tsx          routes; '/' is the landing page, role areas are /citizen /worker /admin
  features/
    landing/              public landing page (see below)
    auth/LoginPage.tsx    sign in; honors ?next=/citizen/... for the same role only
    citizen/ worker/ admin/   one file per screen
  components/             shared UI (AppShell, HazardMap, StatusBadge, Logo, ContourArt, ui.tsx ...)
  api/                    index.ts routes calls to Supabase, falling back to mock.ts (offline demo data)
  data/                   areas, categories, accounts, hazard photos, seed generator
  store/                  session, connection mode, mock database (Zustand)
  lib/                    status metadata, alerts, payroll period, helpers
supabase/schema.sql       database schema
scripts/seed.ts           Supabase seeder
public/hazards/           team-supplied hazard photos
```

Screens only import `api` from `src/api`. Do not call Supabase directly from a screen, or the offline fallback will break.

### Landing page (`src/features/landing/`)

- `Landing.tsx`: page shell, sticky nav, hero, closing call to action, footer.
- `HeroMap.tsx`: the hero stage. An authored SVG map of the four zones, a phone mockup and an admin panel that react when you drop a pin. Routing uses the app's real `routeToArea` and area bounds.
- `Story.tsx`: scroll-pinned story that follows one report through citizen, admin, worker and proof (desktop). Below `lg` each step shows its own phone.
- `Sections.tsx`: Gap, Alerts, Accountability (proof slider and demo-data table), For LGUs (flow and interest form), Demo accounts.
- `Parts.tsx`: shared pieces: `Rings` (the sound-ring motif), `Duotone` (photo treatment with geotag stamp), `Phone`, `AdminPanel`, `ProofArt`.

## Design system

Defined in `src/index.css` (`@theme`).

- Colors: paper ground `#f6f5f0`, ink `#16231f`, brand green `#0f5c4d` (50/100/600/700/800), one lime **signal** accent `#c4e86b` (hover `signal-hover`, pale `signal-50`, and `signal-ink` `#3f5f0d` for text on pale lime). Lime buttons always carry dark ink text. The nav and primary buttons on light backgrounds add a thin green ring so the lime reads against paper.
- Report statuses always use color **plus** icon **plus** label (`StatusBadge`). Never color alone. Status colors come from the brand family: pending = warm neutral, assigned = teal, in progress = lime, resolved = brand green (`--color-st-*` in `src/index.css`, map pins in `src/lib/status.ts`).
- Type: Bricolage Grotesque (display) and Public Sans (body), both self-hosted via Fontsource.
- Logo: the team's S-pin mark with sound rings and the SIGAW wordmark. Source art was raster, so it is traced to vectors in `src/components/logoPaths.ts` (generated, do not hand-edit) and rendered by `Logo` / `LogoMark` in `src/components/Logo.tsx` (`tone="dark"` on light backgrounds, `tone="light"` on green). Clean SVG exports are in `public/brand/` (`sigaw-logo.svg`, `sigaw-logo-reversed.svg`, `sigaw-mark.svg`); the app icon is `public/favicon.svg` and `public/apple-touch-icon.png`. If the logo changes, re-trace from the new art.
- Motif: topographic contour lines (`ContourArt`) and concentric sound rings (`Rings`).
- Accessibility baseline: keyboard operable, visible focus, 4.5:1 contrast, reduced motion respected.

## Ground rules

1. **No invented claims.** There are no real users, statistics, testimonials or partner logos. Everything in the app and on the landing page is sample data and is labelled that way.
2. **Be honest about simulated features.** SMS, email and payment processing are simulated. Never present them as production integrations.
3. **Do not commit secrets.** `.env` is ignored. `SUPABASE_SERVICE_ROLE_KEY` is for the seed script only and must never ship in the frontend.
4. **Photos:** the files in `public/hazards/` were supplied by the team and their sources were not recorded. Confirm usage rights before sharing the site widely.
5. Terminology: LGU, barangay, area, report, hazard, alert, worker, payroll.

## Known schema deviations from the README

Flagged in `supabase/schema.sql`: `USER` is named `app_user` (reserved word); `report_status` gains `in_progress` (approved); `alert.report_id` is nullable (approved); `notification` gains nullable `report_id` and `message`, and `alert_id` becomes nullable (**not yet approved**).
