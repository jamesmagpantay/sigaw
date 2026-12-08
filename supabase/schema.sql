-- SIGAW schema: the 9 README tables on Postgres + PostGIS.
-- Run in the Supabase SQL editor (or `psql`). Safe to re-run: it drops and recreates.
--
-- Deviations from SIGAW_README.md (flagged for review):
--   1. USER is named app_user ("user" is a reserved word in Postgres).
--   2. report_status gains 'in_progress' (approved).
--   3. alert.report_id is nullable (approved), so general warnings are possible.
--   4. notification gains nullable report_id + message, and alert_id becomes nullable,
--      so citizens can be notified of status changes (e.g. "your report was resolved").
--      NOT YET APPROVED: remove these columns if you want the ERD exactly as written.

create extension if not exists postgis;

drop table if exists payroll, notification, alert, assignment, report_photo, report, app_user, hazard_category, area cascade;
drop type if exists user_role, report_status, alert_type, payroll_status cascade;

create type user_role      as enum ('citizen', 'worker', 'admin');
create type report_status  as enum ('pending', 'assigned', 'in_progress', 'resolved');
create type alert_type     as enum ('disaster', 'hazard', 'advisory', 'announcement');
create type payroll_status as enum ('pending', 'paid');

create table area (
  area_id    uuid primary key default gen_random_uuid(),
  area_name  text not null,
  city_muni  text not null,
  lgu_name   text not null,
  boundary   geometry(Polygon, 4326)
);

create table hazard_category (
  category_id uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text
);

create table app_user (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  area_id   uuid references area(area_id),
  full_name text not null,
  email     text not null unique,
  role      user_role not null
);

create table report (
  report_id   uuid primary key default gen_random_uuid(),
  user_id     uuid not null references app_user(user_id),
  category_id uuid not null references hazard_category(category_id),
  area_id     uuid references area(area_id),
  description text not null,
  latitude    double precision not null check (latitude between -90 and 90),
  longitude   double precision not null check (longitude between -180 and 180),
  status      report_status not null default 'pending',
  created_at  timestamptz not null default now()
);
create index on report (area_id, status);
create index on report (user_id);

create table report_photo (
  photo_id    uuid primary key default gen_random_uuid(),
  report_id   uuid not null references report(report_id) on delete cascade,
  image_url   text not null,
  uploaded_at timestamptz not null default now()
);

create table assignment (
  assignment_id   uuid primary key default gen_random_uuid(),
  report_id       uuid not null references report(report_id) on delete cascade,
  worker_id       uuid not null references app_user(user_id),
  assigned_at     timestamptz not null default now(),
  action_taken    text,
  proof_photo_url text,
  resolved_at     timestamptz
);
create index on assignment (worker_id);
create index on assignment (report_id);

create table alert (
  alert_id   uuid primary key default gen_random_uuid(),
  report_id  uuid references report(report_id) on delete set null,
  area_id    uuid not null references area(area_id),
  alert_type alert_type not null,
  message    text not null,
  created_at timestamptz not null default now()
);

create table notification (
  notif_id  uuid primary key default gen_random_uuid(),
  user_id   uuid not null references app_user(user_id) on delete cascade,
  alert_id  uuid references alert(alert_id) on delete cascade,
  report_id uuid references report(report_id) on delete cascade,
  message   text,
  is_read   boolean not null default false,
  sent_at   timestamptz not null default now()
);
create index on notification (user_id, is_read);

create table payroll (
  payroll_id uuid primary key default gen_random_uuid(),
  worker_id  uuid not null references app_user(user_id),
  admin_id   uuid not null references app_user(user_id),
  amount     numeric(10, 2) not null check (amount >= 0),
  pay_period text not null,
  status     payroll_status not null default 'pending',
  paid_at    timestamptz
);
create index on payroll (worker_id);

-- ---------------------------------------------------------------- helpers
create or replace function app_role() returns user_role
language sql stable security definer set search_path = public as
$$ select role from app_user where user_id = auth.uid() $$;

create or replace function app_area() returns uuid
language sql stable security definer set search_path = public as
$$ select area_id from app_user where user_id = auth.uid() $$;

-- ---------------------------------------------------------------- area routing
create or replace function route_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.area_id is null then
    select a.area_id into new.area_id
    from area a
    where a.boundary is not null
      and st_contains(a.boundary, st_setsrid(st_makepoint(new.longitude, new.latitude), 4326))
    limit 1;
  end if;
  return new;
end $$;
create trigger trg_route_report before insert on report
  for each row execute function route_report();

-- ---------------------------------------------------------------- lifecycle
create or replace function on_assignment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare reporter uuid;
begin
  update report set status = 'assigned' where report_id = new.report_id and status = 'pending';
  select user_id into reporter from report where report_id = new.report_id;
  insert into notification (user_id, report_id, message)
    values (reporter, new.report_id, 'A worker has been assigned to your report.');
  insert into notification (user_id, report_id, message)
    values (new.worker_id, new.report_id, 'You have a new assignment.');
  return new;
end $$;
create trigger trg_assignment_insert after insert on assignment
  for each row execute function on_assignment_insert();

create or replace function on_assignment_resolved() returns trigger
language plpgsql security definer set search_path = public as $$
declare reporter uuid;
begin
  if new.resolved_at is not null and old.resolved_at is null then
    update report set status = 'resolved' where report_id = new.report_id;
    select user_id into reporter from report where report_id = new.report_id;
    insert into notification (user_id, report_id, message)
      values (reporter, new.report_id, 'Your report was resolved. See the proof photo.');
  end if;
  return new;
end $$;
create trigger trg_assignment_resolved after update on assignment
  for each row execute function on_assignment_resolved();

-- ---------------------------------------------------------------- alert fan-out
create or replace function on_alert_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notification (user_id, alert_id, message)
    select user_id, new.alert_id, new.message
    from app_user
    where area_id = new.area_id and role <> 'admin';
  return new;
end $$;
create trigger trg_alert_insert after insert on alert
  for each row execute function on_alert_insert();

-- ---------------------------------------------------------------- row level security
alter table area            enable row level security;
alter table hazard_category enable row level security;
alter table app_user        enable row level security;
alter table report          enable row level security;
alter table report_photo    enable row level security;
alter table assignment      enable row level security;
alter table alert           enable row level security;
alter table notification    enable row level security;
alter table payroll         enable row level security;

create policy area_read     on area            for select to authenticated using (true);
create policy area_admin    on area            for all    to authenticated using (app_role() = 'admin') with check (app_role() = 'admin');
create policy cat_read      on hazard_category for select to authenticated using (true);
create policy cat_admin     on hazard_category for all    to authenticated using (app_role() = 'admin') with check (app_role() = 'admin');

create policy user_read     on app_user for select to authenticated using (true);
create policy user_admin    on app_user for all    to authenticated using (app_role() = 'admin') with check (app_role() = 'admin');

create policy report_read   on report for select to authenticated
  using (user_id = auth.uid() or area_id = app_area() or app_role() in ('worker', 'admin'));
create policy report_insert on report for insert to authenticated
  with check (user_id = auth.uid());
create policy report_update on report for update to authenticated
  using (app_role() = 'admin'
         or exists (select 1 from assignment a where a.report_id = report.report_id and a.worker_id = auth.uid()));

create policy photo_read    on report_photo for select to authenticated using (true);
create policy photo_insert  on report_photo for insert to authenticated with check (true);

create policy asg_read      on assignment for select to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin'
         or exists (select 1 from report r where r.report_id = assignment.report_id and r.user_id = auth.uid()));
create policy asg_admin     on assignment for insert to authenticated with check (app_role() = 'admin');
create policy asg_update    on assignment for update to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin');

create policy alert_read    on alert for select to authenticated
  using (area_id = app_area() or app_role() = 'admin');
create policy alert_admin   on alert for insert to authenticated with check (app_role() = 'admin');

create policy notif_read    on notification for select to authenticated using (user_id = auth.uid());
create policy notif_update  on notification for update to authenticated using (user_id = auth.uid());

create policy pay_read      on payroll for select to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin');
create policy pay_admin     on payroll for all to authenticated
  using (app_role() = 'admin') with check (app_role() = 'admin');

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', true)
  on conflict (id) do nothing;
create policy photos_public_read on storage.objects for select using (bucket_id = 'report-photos');
create policy photos_auth_write  on storage.objects for insert to authenticated with check (bucket_id = 'report-photos');

-- Realtime for the live admin map and notifications
alter publication supabase_realtime add table report, notification;
