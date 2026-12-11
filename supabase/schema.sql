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
drop type if exists user_role, report_status, alert_type, payroll_status, pay_method cascade;

create type user_role      as enum ('citizen', 'worker', 'admin');
create type report_status  as enum ('pending', 'assigned', 'in_progress', 'resolved');
create type alert_type     as enum ('disaster', 'hazard', 'advisory', 'announcement');
create type payroll_status as enum ('pending', 'paid');
create type pay_method as enum ('gcash', 'bank', 'cash');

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
  created_at  timestamptz not null default now()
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
  resolved_at     timestamptz,
  replaced_at     timestamptz -- set when the LGU gives the job to another worker
);
create index on assignment (worker_id);
create index on assignment (report_id);
-- Several workers can be on one job (only the LGU adds them), but each worker only once.
create unique index if not exists assignment_one_per_worker on assignment (report_id, worker_id) where replaced_at is null;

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
  paid_at    timestamptz,
  days_worked  numeric(5, 2)  not null check (days_worked >= 0),
  daily_rate   numeric(10, 2) not null check (daily_rate >= 0),
  deductions   numeric(10, 2) not null default 0 check (deductions >= 0),
  pay_method   pay_method,
  pay_ref      text,
  received_at  timestamptz,
  dispute_note text check (dispute_note is null or length(btrim(dispute_note)) > 0),
  constraint payroll_breakdown_chk check (amount = round(days_worked * daily_rate - deductions, 2)),
  constraint payroll_paid_proof_chk check (status = 'pending' or (pay_method is not null and length(btrim(pay_ref)) > 0 and paid_at is not null))
);
create index on payroll (worker_id);
create unique index payroll_worker_period_uq on payroll (worker_id, pay_period);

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
create or replace function submit_report(p_category uuid, p_description text, p_lat double precision, p_lng double precision, p_photos text[] default '{}')
returns table (out_report_id uuid, out_entry_id uuid, out_merged boolean)
language plpgsql security definer set search_path = public as $$
declare
  me         uuid := auth.uid();
  here       geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  parent_id  uuid;
  new_entry  uuid;
  new_report uuid;
  url        text;
begin
  if me is null then raise exception 'Sign in to report a hazard'; end if;
  if coalesce(array_length(p_photos, 1), 0) > 4 then raise exception 'A report can have at most 4 photos.'; end if;
  -- Photos must be files this person uploaded to the report-photos bucket.
  foreach url in array p_photos loop
    if url !~ ('/storage/v1/object/public/report-photos/' || me::text || '/') then raise exception 'That photo was not uploaded by you.'; end if;
  end loop;

  select r.report_id into parent_id
  from report r
  where r.category_id = p_category
    and r.status in ('pending', 'assigned', 'in_progress')
    and st_dwithin(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, here, 50)
  order by st_distance(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, here)
  limit 1;

  if parent_id is not null then
    insert into report_entry (report_id, user_id, description)
      values (parent_id, me, p_description) returning entry_id into new_entry;
    update report
       set report_count    = report_count + 1,
           severity_tier   = greatest(severity_tier, cluster_tier(report_count + 1)),
           impact_radius_m = greatest(impact_radius_m, cluster_radius(report_count + 1))
     where report_id = parent_id;
    foreach url in array p_photos loop
      insert into report_photo (report_id, entry_id, image_url) values (parent_id, new_entry, url);
    end loop;
    return query select parent_id, new_entry, true;
    return;
  end if;

  insert into report (user_id, category_id, description, latitude, longitude)
    values (me, p_category, p_description, p_lat, p_lng) returning report_id into new_report;
  foreach url in array p_photos loop
    insert into report_photo (report_id, entry_id, image_url) values (new_report, null, url);
  end loop;
  return query select new_report, null::uuid, false;
end $$;
grant execute on function submit_report(uuid, text, double precision, double precision, text[]) to authenticated;

-- ---------------------------------------------------------------- lifecycle
create or replace function on_assignment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update report set status = 'assigned' where report_id = new.report_id and status = 'pending';
  if found then
    insert into notification (user_id, report_id, message)
      select distinct u, new.report_id, 'A worker has been assigned to your report.'
      from (select user_id as u from report where report_id = new.report_id
            union select user_id from report_entry where report_id = new.report_id) people;
  end if;
  if new.worker_id is distinct from auth.uid() then
    insert into notification (user_id, report_id, message)
      values (new.worker_id, new.report_id, 'You have a new assignment.');
  end if;
  return new;
end $$;

create trigger trg_assignment_insert after insert on assignment
  for each row execute function on_assignment_insert();

-- The city a report belongs to: its zone's city, or the nearest zone's when it falls between zones.
create or replace function report_city(p_report uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(own.city_muni, (
    select a.city_muni from area a where a.boundary is not null
    order by st_distance(a.boundary::geography, st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography) limit 1))
  from report r left join area own on own.area_id = r.area_id
  where r.report_id = p_report
$$;

-- Every city has its own workers: no assignment may cross a city border, whoever makes it.
create or replace function guard_assignment_city() returns trigger
language plpgsql security definer set search_path = public as $$
declare worker_city text;
begin
  select a.city_muni into worker_city from app_user u join area a on a.area_id = u.area_id where u.user_id = new.worker_id;
  if worker_city is null then raise exception 'This worker has no assigned area yet.'; end if;
  if worker_city is distinct from report_city(new.report_id) then
    raise exception 'This job is in another city. Only workers of that city can take it.';
  end if;
  return new;
end $$;
drop trigger if exists trg_assignment_city on assignment;
create trigger trg_assignment_city before insert on assignment
  for each row execute function guard_assignment_city();

-- A worker takes a pending report themselves: inside their own area or up to 1 km outside it, in the same city
-- (keep in step with NEARBY_M in src/lib/nearby.ts). The row lock means two workers cannot take the same job.
create or replace function accept_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep  report;
  near boolean;
begin
  if app_role() is distinct from 'worker' then raise exception 'Only workers can accept jobs.'; end if;
  if app_area() is null then raise exception 'You have no assigned area yet.'; end if;

  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status <> 'pending' or exists (select 1 from assignment where report_id = p_report and replaced_at is null) then
    raise exception 'Another worker already accepted this job.';
  end if;

  select st_dwithin(a.boundary::geography, st_setsrid(st_makepoint(rep.longitude, rep.latitude), 4326)::geography, 1000)
    into near from area a where a.area_id = app_area();
  if near is not true then raise exception 'This report is too far from your assigned area.'; end if;

  -- The assignment triggers check the city, set the status to assigned and notify the reporter.
  insert into assignment (report_id, worker_id) values (p_report, auth.uid());
end $$;
revoke execute on function accept_report(uuid) from public, anon;
grant execute on function accept_report(uuid) to authenticated;

-- The admin gives a report to a worker, taking it off the previous one. p_current is the worker the admin saw on it
-- (null for none): if someone accepted or reassigned it meanwhile, nothing changes and the admin is told.
create or replace function assign_report(p_report uuid, p_worker uuid, p_current uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep    report;
  holder assignment;
  others int;
begin
  if app_role() is distinct from 'admin' then raise exception 'Only the LGU admin can assign workers.'; end if;

  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status = 'resolved' then raise exception 'This report has already been resolved.'; end if;
  if not exists (select 1 from app_user where user_id = p_worker and role = 'worker') then raise exception 'This worker no longer exists.'; end if;

  if p_current is null then
    if exists (select 1 from assignment where report_id = p_report and replaced_at is null) then
      raise exception 'This job already has a crew. Check it and try again.';
    end if;
  else
    select * into holder from assignment where report_id = p_report and worker_id = p_current and replaced_at is null;
    if not found then raise exception 'That worker is no longer on this job. Nothing was changed.'; end if;
    if holder.resolved_at is not null then raise exception 'That worker has already finished their part.'; end if;
  end if;
  if exists (select 1 from assignment where report_id = p_report and worker_id = p_worker and replaced_at is null) then
    raise exception 'This worker is already on this job.';
  end if;

  if p_current is not null then
    update assignment set replaced_at = now() where assignment_id = holder.assignment_id;
    insert into notification (user_id, report_id, message) values (p_current, p_report, 'One of your jobs was given to another worker.');
  end if;
  select count(*) into others from assignment where report_id = p_report and replaced_at is null;
  insert into assignment (report_id, worker_id) values (p_report, p_worker);
  -- With nobody else on the job, the new worker starts from the beginning.
  if others = 0 then update report set status = 'assigned' where report_id = p_report; end if;
end $$;
revoke execute on function assign_report(uuid, uuid, uuid) from public, anon;
grant execute on function assign_report(uuid, uuid, uuid) to authenticated;

create or replace function add_report_worker(p_report uuid, p_worker uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rep report;
begin
  if app_role() is distinct from 'admin' then raise exception 'Only the LGU admin can add workers to a job.'; end if;

  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status = 'resolved' then raise exception 'This report has already been resolved.'; end if;
  if not exists (select 1 from app_user where user_id = p_worker and role = 'worker') then raise exception 'This worker no longer exists.'; end if;
  if exists (select 1 from assignment where report_id = p_report and worker_id = p_worker and replaced_at is null) then
    raise exception 'This worker is already on this job.';
  end if;

  insert into assignment (report_id, worker_id) values (p_report, p_worker);
end $$;
revoke execute on function add_report_worker(uuid, uuid) from public, anon;
grant execute on function add_report_worker(uuid, uuid) to authenticated;

-- The report is resolved, and everyone on the thread told, once nobody on the job is still working.
create or replace function finish_report_if_done(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from assignment where report_id = p_report and replaced_at is null and resolved_at is not null)
     and not exists (select 1 from assignment where report_id = p_report and replaced_at is null and resolved_at is null)
     and exists (select 1 from report where report_id = p_report and status <> 'resolved') then
    update report set status = 'resolved' where report_id = p_report;
    insert into notification (user_id, report_id, message)
      select distinct u, p_report, 'Your report was resolved. See the proof photo.'
      from (select user_id as u from report where report_id = p_report
            union select user_id from report_entry where report_id = p_report) people;
  end if;
end $$;
revoke execute on function finish_report_if_done(uuid) from public, anon, authenticated;

create or replace function on_assignment_resolved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.resolved_at is not null and old.resolved_at is null then perform finish_report_if_done(new.report_id); end if;
  return new;
end $$;

create trigger trg_assignment_resolved after update on assignment
  for each row execute function on_assignment_resolved();

-- Deleting a report: the admin any, a citizen their own while it is pending, unassigned and not joined by others.
create or replace function delete_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rep report;
begin
  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;

  if app_role() is distinct from 'admin' then
    if rep.user_id is distinct from auth.uid() then raise exception 'Only the person who reported this, or the LGU admin, can delete it.'; end if;
    if rep.status <> 'pending' or exists (select 1 from assignment where report_id = p_report) then
      raise exception 'A worker is already on this report, so it can no longer be deleted. Ask the LGU if it was a mistake.';
    end if;
    if exists (select 1 from report_entry where report_id = p_report and user_id is distinct from auth.uid()) then
      raise exception 'Other people have added to this report, so it can no longer be deleted.';
    end if;
  end if;

  delete from report where report_id = p_report;
end $$;
revoke execute on function delete_report(uuid) from public, anon;
grant execute on function delete_report(uuid) to authenticated;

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

-- ---------------------------------------------------------------- privacy: hazards are public, reporters are not
-- True when the signed-in person filed this report or joined it with a follow-up.
-- Security definer, so policies on report and report_entry can use it without checking each other in circles.
create or replace function is_my_report(p_report uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from report where report_id = p_report and user_id = auth.uid())
      or exists (select 1 from report_entry where report_id = p_report and user_id = auth.uid())
$$;
revoke execute on function is_my_report(uuid) from public, anon;
grant execute on function is_my_report(uuid) to authenticated, service_role;

-- The names (never emails) of workers on the caller's own reports.
create or replace function my_report_workers() returns table (user_id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select distinct u.user_id, u.full_name
  from assignment a join app_user u on u.user_id = a.worker_id
  where a.replaced_at is null and is_my_report(a.report_id)
$$;
revoke execute on function my_report_workers() from public, anon;
grant execute on function my_report_workers() to authenticated, service_role;

-- ---------------------------------------------------------------- row level security
-- Edits a worker may make straight from the browser (see migration 012).
create or replace function guard_report_update() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Only edits made straight from the browser (role "authenticated") are checked. Functions and triggers run as the owner.
  if current_user is distinct from 'authenticated' or app_role() = 'admin' then return new; end if;
  if (new.report_id, new.user_id, new.category_id, new.area_id, new.description, new.latitude, new.longitude,
      new.created_at, new.report_count, new.severity_tier, new.impact_radius_m)
     is distinct from
     (old.report_id, old.user_id, old.category_id, old.area_id, old.description, old.latitude, old.longitude,
      old.created_at, old.report_count, old.severity_tier, old.impact_radius_m) then
    raise exception 'Only the LGU admin can change the details of a report.';
  end if;
  if new.status is distinct from old.status and not (old.status = 'assigned' and new.status = 'in_progress') then
    raise exception 'A worker can only start work on an assigned report. Resolving needs the proof photo.';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_report_update on report;
create trigger trg_guard_report_update before update on report
  for each row execute function guard_report_update();


-- The LGU takes a worker off a job.
-- If that leaves nobody, the report goes back to pending. If everyone left has finished, it is resolved.
create or replace function remove_report_worker(p_report uuid, p_worker uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep    report;
  gone   assignment;
  active int;
begin
  if app_role() is distinct from 'admin' then raise exception 'Only the LGU admin can take a worker off a job.'; end if;
  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status = 'resolved' then raise exception 'This report has already been resolved.'; end if;
  select * into gone from assignment where report_id = p_report and worker_id = p_worker and replaced_at is null;
  if not found then raise exception 'That worker is no longer on this job. Nothing was changed.'; end if;
  if gone.resolved_at is not null then raise exception 'That worker has already finished their part, so it stays on record.'; end if;

  update assignment set replaced_at = now() where assignment_id = gone.assignment_id;
  insert into notification (user_id, report_id, message) values (p_worker, p_report, 'You were taken off one of your jobs.');
  select count(*) into active from assignment where report_id = p_report and replaced_at is null;
  if active = 0 then
    update report set status = 'pending' where report_id = p_report;
  else
    perform finish_report_if_done(p_report);
  end if;
end $$;
revoke execute on function remove_report_worker(uuid, uuid) from public, anon;
grant execute on function remove_report_worker(uuid, uuid) to authenticated;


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

-- Names and emails: your own, or all of them for the admin.
create policy user_read     on app_user for select to authenticated using (user_id = auth.uid() or app_role() = 'admin');
create policy user_admin    on app_user for all    to authenticated using (app_role() = 'admin') with check (app_role() = 'admin');

-- Full rows carry the reporter's id, so citizens read only their own directly. Everyone else's come through
-- reports_in_viewport(), without it.
create policy report_read   on report for select to authenticated
  using (user_id = auth.uid() or app_role() in ('worker', 'admin') or is_my_report(report_id));
-- No insert policy: reports are filed through submit_report(), which runs as the owner.
create policy report_update on report for update to authenticated
  using (app_role() = 'admin'
         or exists (select 1 from assignment a where a.report_id = report.report_id and a.worker_id = auth.uid() and a.replaced_at is null and a.resolved_at is null));

create policy entry_read    on report_entry for select to authenticated
  using (user_id = auth.uid() or app_role() in ('worker', 'admin') or is_my_report(report_id));
create policy photo_read    on report_photo for select to authenticated using (true);
-- Photos are stored by submit_report(); only the admin adds one by hand.
create policy photo_insert  on report_photo for insert to authenticated with check (app_role() = 'admin');

create policy asg_read      on assignment for select to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin' or is_my_report(report_id));
create policy asg_admin     on assignment for insert to authenticated with check (app_role() = 'admin');
create policy asg_update    on assignment for update to authenticated
  using ((worker_id = auth.uid() and replaced_at is null and resolved_at is null) or app_role() = 'admin')
  -- A finished job is a record: the worker can resolve it once, then not change it.
  with check ((worker_id = auth.uid() and replaced_at is null) or app_role() = 'admin');

create policy alert_read    on alert for select to authenticated
  using (area_id = app_area() or app_role() = 'admin');
create policy alert_admin   on alert for insert to authenticated with check (app_role() = 'admin');

create policy notif_read    on notification for select to authenticated using (user_id = auth.uid());
create policy notif_update  on notification for update to authenticated using (user_id = auth.uid());

create policy pay_read      on payroll for select to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin');
create policy pay_admin     on payroll for all to authenticated
  using (app_role() = 'admin') with check (app_role() = 'admin');

-- The worker's answer on a payment marked paid: confirm receipt, or dispute it with a note.
create or replace function respond_to_payment(p_payroll uuid, p_received boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare row payroll;
begin
  select * into row from payroll where payroll_id = p_payroll for update;
  if not found or row.worker_id <> auth.uid() then raise exception 'This payment is not yours to confirm.'; end if;
  if row.status <> 'paid' then raise exception 'This payment has not been paid yet.'; end if;
  if p_received then
    update payroll set received_at = now(), dispute_note = null where payroll_id = p_payroll;
  else
    if p_note is null or length(btrim(p_note)) = 0 then raise exception 'Say what is wrong with this payment.'; end if;
    update payroll set received_at = null, dispute_note = btrim(p_note) where payroll_id = p_payroll;
  end if;
end $$;
grant execute on function respond_to_payment(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', true)
  on conflict (id) do nothing;
create policy photos_public_read on storage.objects for select using (bucket_id = 'report-photos');
-- Everyone writes only into a folder named after their own user id; JPEG, PNG or WebP up to 5 MB.
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'report-photos';
create policy photos_auth_write  on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime for the live admin map and notifications
alter publication supabase_realtime add table report, report_entry, assignment, notification;

-- ---------------------------------------------------------------- viewport loading (migration 002)
-- Reports inside a map viewport, so the map loads only what it shows.
-- The public map: every report in view, whoever filed it. The reporter's id is blanked unless it is the caller's own
-- or the caller is the admin.
create or replace function reports_in_viewport(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_status report_status[] default null, p_area uuid default null
) returns setof report
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  r        report;
  is_admin boolean := app_role() = 'admin';
begin
  if auth.uid() is null then return; end if;
  for r in
    select rep.* from report rep
    where st_setsrid(st_makepoint(rep.longitude, rep.latitude), 4326) && st_makeenvelope(p_west, p_south, p_east, p_north, 4326)
      and (p_status is null or rep.status = any(p_status))
      and (p_area is null or rep.area_id = p_area)
  loop
    if is_admin is not true and r.user_id is distinct from auth.uid() then r.user_id := null; end if;
    return next r;
  end loop;
end $$;
revoke execute on function reports_in_viewport(double precision, double precision, double precision, double precision, report_status[], uuid) from public, anon;
grant execute on function reports_in_viewport(double precision, double precision, double precision, double precision, report_status[], uuid) to authenticated, service_role;


-- ---------------------------------------------------------------- table privileges
-- Newer Supabase projects do not grant these automatically. Row level security above still limits rows.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;

-- A person may mark their notifications read, not rewrite them (after the blanket grants above).
revoke update on notification from authenticated;
grant update (is_read) on notification to authenticated;
