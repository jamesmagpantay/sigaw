-- Migration 004: who can take a job.
--   * Workers can accept pending reports in or near their area (up to 1 km), in the same city.
--   * The LGU admin can assign any worker of the same city. Reassigning takes the job off the previous worker.
--   * A job has at most one worker at a time.
-- Run the whole file once in the Supabase SQL Editor (after 003). Safe to re-run. Nothing is deleted: where a report
-- already had several unfinished assignments from past reassigning, the older ones are marked as replaced.

begin;

alter table assignment add column if not exists replaced_at timestamptz;

update assignment a set replaced_at = now()
where a.resolved_at is null and a.replaced_at is null
  and exists (select 1 from assignment b where b.report_id = a.report_id and b.replaced_at is null
              and (b.assigned_at, b.assignment_id) > (a.assigned_at, a.assignment_id));

-- At most one worker on a job at a time, whatever path the assignment came from.
create unique index if not exists assignment_one_active on assignment (report_id) where replaced_at is null and resolved_at is null;

create or replace function on_assignment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare reporter uuid;
begin
  update report set status = 'assigned' where report_id = new.report_id and status = 'pending';
  select user_id into reporter from report where report_id = new.report_id;
  insert into notification (user_id, report_id, message)
    values (reporter, new.report_id, 'A worker has been assigned to your report.');
  -- A worker who accepted the job themselves does not need to be told about it.
  if new.worker_id is distinct from auth.uid() then
    insert into notification (user_id, report_id, message)
      values (new.worker_id, new.report_id, 'You have a new assignment.');
  end if;
  return new;
end $$;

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
  rep      report;
  holder   uuid;
  who      text;
begin
  if app_role() is distinct from 'admin' then raise exception 'Only the LGU admin can assign workers.'; end if;

  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status = 'resolved' then raise exception 'This report has already been resolved.'; end if;
  if not exists (select 1 from app_user where user_id = p_worker and role = 'worker') then raise exception 'This worker no longer exists.'; end if;

  select a.worker_id, u.full_name into holder, who
    from assignment a join app_user u on u.user_id = a.worker_id
    where a.report_id = p_report and a.replaced_at is null and a.resolved_at is null;
  if holder is distinct from p_current then
    if holder is null then raise exception 'The worker on this job changed. Check it and try again.'; end if;
    raise exception '% is now on this job. Nothing was changed.', who;
  end if;
  if holder = p_worker then raise exception 'This worker is already on this job.'; end if;

  if holder is not null then
    update assignment set replaced_at = now() where report_id = p_report and replaced_at is null and resolved_at is null;
    insert into notification (user_id, report_id, message) values (holder, p_report, 'One of your jobs was given to another worker.');
  end if;
  insert into assignment (report_id, worker_id) values (p_report, p_worker);
  -- The new worker starts from the beginning, even if the previous one had already started.
  update report set status = 'assigned' where report_id = p_report;
end $$;
revoke execute on function assign_report(uuid, uuid, uuid) from public, anon;
grant execute on function assign_report(uuid, uuid, uuid) to authenticated;

-- A worker who was taken off a job can no longer change it.
drop policy if exists report_update on report;
create policy report_update on report for update to authenticated
  using (app_role() = 'admin'
         or exists (select 1 from assignment a where a.report_id = report.report_id and a.worker_id = auth.uid() and a.replaced_at is null));
drop policy if exists asg_update on assignment;
create policy asg_update    on assignment for update to authenticated
  using ((worker_id = auth.uid() and replaced_at is null) or app_role() = 'admin');

commit;
