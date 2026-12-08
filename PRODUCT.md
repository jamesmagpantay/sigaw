# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Confirmed by the user: React + Vite + TypeScript, Tailwind CSS v4, shadcn/ui, Lucide, Recharts, Leaflet + OpenStreetMap, Zustand, Supabase (Postgres + PostGIS, Auth, Storage, Realtime) with a mock-data offline fallback. Deploy target: Vercel. Package manager: npm.

## Users

- **Citizen**: a resident of an LGU area who spots an environmental hazard (clogged drainage, overgrown grass) and wants the LGU to act. Files reports with photos and a location, receives area alerts and status notifications.
- **Worker**: an LGU field worker. Receives assigned reports, takes action, uploads proof, views payroll and payment history.
- **Admin**: LGU staff. Manages workers and users, monitors and assigns reports, issues area alerts, runs digital payroll.

Primary audience of the demo: a live presentation (desktop-first, projector or laptop) by Group 4.

## Product Purpose

SIGAW (System for Incident Geotagging, Alerting and Watch) is a community platform where citizens report environmental hazards with geotagged photos and LGU workers in the area act on them. LGUs often do not know where hazards are even though citizens see them first; cleaning crews react instead of responding. Success is a report moving pending -> assigned -> (in progress) -> resolved with accountable proof, and payroll handled digitally instead of in person.

## Positioning

Geotagged citizen reports routed automatically to the responsible area's LGU, with assignment records and proof-of-resolution photos that create accountability between citizens and government, plus area alerts for disasters and digital worker payroll in one system.

## Operating Context

- Demo location: Sta. Mesa, Manila (LGU: City of Manila), seeded with a few barangay-level areas. English and Filipino mixed in sample content.
- Report lifecycle per README: citizen files report -> routed to area, `pending` -> worker assigned, `assigned` -> worker acts and uploads proof -> `resolved` with resolution time.
- Database: the 9 README tables (AREA, HAZARD_CATEGORY, USER, REPORT, REPORT_PHOTO, ASSIGNMENT, ALERT, NOTIFICATION, PAYROLL), populated with realistic seeded mock data.

## Capabilities and Constraints

- Real: login (Supabase Auth with seeded fake credentials), report submission, map, assignment, status updates, proof upload, alerts, notifications, dashboards computed from data.
- Simulated: SMS/email, payment processing (mock receipt), GPS fallback. Never present these as production integrations.
- Schema changes approved by the user: add an `in_progress` report status; make `ALERT.report_id` optional.
- Terminology: LGU, barangay, area, report, hazard, alert, worker, payroll.
- Photos: sourced from the internet under free licenses, credits recorded; placeholders where nothing fits.

## Brand Commitments

The team's logo is an S drawn as one line that ends in a map pin with a lime dot, with sound rings leaving it, plus a heavy rounded wordmark whose A holds a small pin. It is traced to vectors in `src/components/logoPaths.ts` and exported in `public/brand/`. ("Sigaw" means "shout" in Filipino.)

## Evidence on Hand

Only `SIGAW_README.md`. No real users, statistics, testimonials or photos exist; do not fabricate claims. All data is clearly demo data.

## Product Principles

1. The report-to-resolution loop is the story; every screen serves it.
2. The map is the primary surface for hazards; avoid decorative cards.
3. Status is always legible (color plus icon plus text).
4. Simulated features are honest about being simulated.
5. Demo reliability beats feature breadth.

## Accessibility & Inclusion

Keyboard operable, visible focus, 4.5:1 contrast, status not conveyed by color alone, reduced motion respected. Bilingual (English/Filipino) content.
