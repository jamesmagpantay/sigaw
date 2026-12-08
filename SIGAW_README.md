# SIGAW

**System for Incident Geotagging, Alerting and Watch**

A community platform where citizens report environmental hazards with geotagged photos, and government workers in the area act on them. Built by Group 4.

## The Problem

Local government units (LGUs) often do not know where hazards are, such as clogged drainages and overgrown grass, even though citizens are the ones who see and experience them first hand. Cleaning crews end up reacting instead of responding to reports.

## The Solution

SIGAW lets citizens post geotagged photos of hazards. Workers assigned to that area receive the report, act on it, and submit proof. The admin also handles worker payroll digitally instead of through in-person salary receiving.

## Users and Roles

| Role | What they do |
|---|---|
| Citizen | Files hazard reports with photos and location, receives alerts |
| Worker | Gets assigned reports, takes action, uploads proof of resolution |
| Admin | Manages workers, issues payroll |

## Features

- Geotagged hazard reporting with one or more photos
- Hazard categories (for example, clogged drainage, overgrown grass)
- Area-based routing to the responsible LGU
- Worker assignment with action taken and proof photo
- Area alerts and user notifications, useful during disasters
- Digital worker payroll

## Database Design (ERD)

Nine tables, centered on `REPORT`.

```
AREA (PK area_id, area_name, city_muni, lgu_name)

HAZARD_CATEGORY (PK category_id, name, description)

USER (PK user_id, FK area_id, full_name, email, role)

REPORT (PK report_id, FK user_id, FK category_id, FK area_id,
        description, latitude, longitude, status, created_at)

REPORT_PHOTO (PK photo_id, FK report_id, image_url, uploaded_at)

ASSIGNMENT (PK assignment_id, FK report_id, FK worker_id,
            assigned_at, action_taken, proof_photo_url, resolved_at)

ALERT (PK alert_id, FK report_id, FK area_id,
       alert_type, message, created_at)

NOTIFICATION (PK notif_id, FK user_id, FK alert_id, is_read, sent_at)

PAYROLL (PK payroll_id, FK worker_id, FK admin_id,
         amount, pay_period, status, paid_at)
```

`USER.role` is one of `citizen`, `worker`, or `admin`.

### Relationships

| From | To | Type |
|---|---|---|
| AREA | USER | 1 to many |
| AREA | REPORT | 1 to many |
| AREA | ALERT | 1 to many |
| USER (citizen) | REPORT | 1 to many |
| HAZARD_CATEGORY | REPORT | 1 to many |
| REPORT | REPORT_PHOTO | 1 to many |
| REPORT | ASSIGNMENT | 1 to many |
| USER (worker) | ASSIGNMENT | 1 to many |
| REPORT | ALERT | 1 to many |
| ALERT | NOTIFICATION | 1 to many |
| USER | NOTIFICATION | 1 to many |
| USER (worker) | PAYROLL | 1 to many |
| USER (admin) | PAYROLL | 1 to many (issues pay) |

## Report Lifecycle

1. A citizen files a report with photo, description, category, and location.
2. The report is routed to the matching area and set to `pending`.
3. A worker is assigned and the status changes to `assigned`.
4. The worker takes action and uploads a proof photo.
5. The report is marked `resolved` with a resolution time.

## Societal Impact

SIGAW empowers citizens to help keep their community safe and clean. Geotagged reports let LGUs respond faster, and assignment records bring accountability between citizens and local government.

## Team

Group 4
