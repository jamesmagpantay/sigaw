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

drop table if exists payroll, notification, alert, assignment, report_photo, report_entry, report, app_user, hazard_category, area cascade;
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
  created_at  timestamptz not null default now(),
  -- Duplicate threading: citizen reports merged into this one (see submit_report)
  report_count    integer  not null default 1 check (report_count >= 1),
  severity_tier   smallint not null default 1 check (severity_tier between 1 and 3),
  impact_radius_m integer  not null default 25
);
create index on report (area_id, status);
create index on report (user_id);

-- Follow-up citizen reports merged into an existing report (same category, within 50 m).
create table report_entry (
  entry_id    uuid primary key default gen_random_uuid(),
  report_id   uuid not null references report(report_id) on delete cascade,
  user_id     uuid not null references app_user(user_id),
  description text not null,
  created_at  timestamptz not null default now(),
  -- Where the reporter was; the impact area stretches here (within 500 m of the hazard).
  reach_lat   double precision check (reach_lat between -90 and 90),
  reach_lng   double precision check (reach_lng between -180 and 180)
);
create index on report_entry (report_id);

create table report_photo (
  photo_id    uuid primary key default gen_random_uuid(),
  report_id   uuid not null references report(report_id) on delete cascade,
  entry_id    uuid references report_entry(entry_id) on delete cascade, -- null = the original report's photo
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

-- ---------------------------------------------------------------- duplicate threads
-- Severity tier and impact radius for a thread of n citizen reports.
-- Keep in step with tierForCount() / radiusForCount() in src/lib/cluster.ts.
create or replace function cluster_tier(n integer) returns smallint
language sql immutable as
$$ select (case when n >= 6 then 3 when n >= 3 then 2 else 1 end)::smallint $$;

create or replace function cluster_radius(n integer) returns integer
language sql immutable as
$$ select least(150, 25 + 25 * (n - 1)) $$;

-- Files a citizen report. If an open (pending / assigned / in_progress) report of the same category
-- exists within 50 m, the new report becomes an entry in that thread and the thread escalates;
-- otherwise a new report is created. One transaction, so concurrent submissions cannot split a thread.
create or replace function submit_report(
  p_category uuid, p_description text, p_lat double precision, p_lng double precision,
  p_reach_lat double precision default null, p_reach_lng double precision default null)
returns table (out_report_id uuid, out_entry_id uuid, out_merged boolean)
language plpgsql security definer set search_path = public as $$
declare
  me         uuid := auth.uid();
  here       geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  parent_id  uuid;
  parent_pt  geography;
  new_entry  uuid;
  new_report uuid;
  r_lat      double precision;
  r_lng      double precision;
begin
  if me is null then raise exception 'Sign in to report a hazard'; end if;

  select r.report_id into parent_id
  from report r
  where r.category_id = p_category
    and r.status in ('pending', 'assigned', 'in_progress')
    and st_dwithin(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, here, 50)
  order by st_distance(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, here)
  limit 1;

  if parent_id is not null then
    select st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography into parent_pt from report r where r.report_id = parent_id;
    -- The impact stretches to where the reporter is, but only if they are within 500 m of the hazard.
    if p_reach_lat is not null and p_reach_lng is not null
       and st_dwithin(parent_pt, st_setsrid(st_makepoint(p_reach_lng, p_reach_lat), 4326)::geography, 500) then
      r_lat := p_reach_lat; r_lng := p_reach_lng;
    end if;
    insert into report_entry (report_id, user_id, description, reach_lat, reach_lng)
      values (parent_id, me, p_description, r_lat, r_lng) returning entry_id into new_entry;
    update report
       set report_count    = report_count + 1,
           severity_tier   = greatest(severity_tier, cluster_tier(report_count + 1)),
           impact_radius_m = greatest(impact_radius_m, cluster_radius(report_count + 1))
     where report_id = parent_id;
    return query select parent_id, new_entry, true;
    return;
  end if;

  insert into report (user_id, category_id, description, latitude, longitude)
    values (me, p_category, p_description, p_lat, p_lng) returning report_id into new_report;
  return query select new_report, null::uuid, false;
end $$;
grant execute on function submit_report(uuid, text, double precision, double precision, double precision, double precision) to authenticated;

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
alter table report_entry    enable row level security;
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

create policy entry_read    on report_entry for select to authenticated using (true);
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
alter publication supabase_realtime add table report, report_entry, notification;

-- ---------------------------------------------------------------- viewport loading (migration 002)
-- Reports inside a map viewport, so the map loads only what it shows.
-- && against ST_MakeEnvelope is answered by the gist index below. Runs with the caller's rights (RLS applies).
create index if not exists report_location_gix on report using gist (st_setsrid(st_makepoint(longitude, latitude), 4326));

create or replace function reports_in_viewport(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_status report_status[] default null, p_area uuid default null
) returns setof report
language sql stable security invoker as
$$
  select r.* from report r
  where st_setsrid(st_makepoint(r.longitude, r.latitude), 4326) && st_makeenvelope(p_west, p_south, p_east, p_north, 4326)
    and (p_status is null or r.status = any(p_status))
    and (p_area is null or r.area_id = p_area)
$$;
grant execute on function reports_in_viewport(double precision, double precision, double precision, double precision, report_status[], uuid) to authenticated, service_role;


-- Impact zone of a report as a polygon: the hazard patch plus a corridor to every neighbor who reported from elsewhere.
-- The web app draws the same footprint as a smooth heat surface (it also follows streets).
create or replace function impact_zone(p_report_id uuid) returns geometry
language sql stable security invoker as
$$
  with r as (select longitude, latitude from report where report_id = p_report_id),
  parts as (
    select st_buffer(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, 38)::geometry as g from r
    union all
    select st_buffer(st_makeline(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326),
                                 st_setsrid(st_makepoint(e.reach_lng, e.reach_lat), 4326))::geography, 20)::geometry
    from r, report_entry e where e.report_id = p_report_id and e.reach_lat is not null and e.reach_lng is not null
  )
  select st_union(g) from parts
$$;
grant execute on function impact_zone(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- table privileges
-- Newer Supabase projects do not grant these automatically. Row level security above still limits rows.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
