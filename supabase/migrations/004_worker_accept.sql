-- Migration 004: workers can accept pending reports in or near their area. Run once in the Supabase SQL Editor (after 003).
-- Safe to re-run. It only replaces functions: no table, report or account is changed.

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

-- A worker takes a pending report themselves. Allowed inside their own area and up to 1 km outside it
-- (keep in step with NEARBY_M in src/lib/nearby.ts). The row lock means two workers cannot take the same job.
create or replace function accept_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep  report;
  near boolean;
begin
  if app_role() is distinct from 'worker' then raise exception 'Only workers can accept jobs.'; end if;

  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status <> 'pending' then raise exception 'Another worker already accepted this job.'; end if;

  select st_dwithin(a.boundary::geography, st_setsrid(st_makepoint(rep.longitude, rep.latitude), 4326)::geography, 1000)
    into near from area a where a.area_id = app_area();
  if near is not true then raise exception 'This report is too far from your assigned area.'; end if;

  -- The assignment trigger sets the status to assigned and notifies the reporter.
  insert into assignment (report_id, worker_id) values (p_report, auth.uid());
end $$;
revoke execute on function accept_report(uuid) from public, anon;
grant execute on function accept_report(uuid) to authenticated;
