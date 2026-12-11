-- Migration 009: several workers can be on one hazard. Only the LGU admin adds them.
--   * A worker can still accept only a pending report nobody is on; they cannot join someone else's job.
--   * Each worker finishes their own part (action taken and proof photo). The report is resolved, and the
--     reporter told, once everyone on the job has finished.
--   * The admin can add a worker (add_report_worker) or swap one for another (assign_report with p_current set).
-- Run the whole file once in the Supabase SQL Editor (after 008). Safe to re-run. No rows are changed.

begin;

-- The old rule allowed one worker per job. Now a worker can be on a job once.
drop index if exists assignment_one_active;
create unique index if not exists assignment_one_per_worker on assignment (report_id, worker_id) where replaced_at is null;

-- Tell the reporter when the first worker is assigned, not for every worker added after.
create or replace function on_assignment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare reporter uuid;
begin
  update report set status = 'assigned' where report_id = new.report_id and status = 'pending';
  if found then
    select user_id into reporter from report where report_id = new.report_id;
    insert into notification (user_id, report_id, message)
      values (reporter, new.report_id, 'A worker has been assigned to your report.');
  end if;
  -- A worker who accepted the job themselves does not need to be told about it.
  if new.worker_id is distinct from auth.uid() then
    insert into notification (user_id, report_id, message)
      values (new.worker_id, new.report_id, 'You have a new assignment.');
  end if;
  return new;
end $$;

-- The report is resolved only when nobody on the job is still working.
create or replace function on_assignment_resolved() returns trigger
language plpgsql security definer set search_path = public as $$
declare reporter uuid;
begin
  if new.resolved_at is not null and old.resolved_at is null
     and not exists (select 1 from assignment where report_id = new.report_id and replaced_at is null and resolved_at is null) then
    update report set status = 'resolved' where report_id = new.report_id;
    select user_id into reporter from report where report_id = new.report_id;
    insert into notification (user_id, report_id, message)
      values (reporter, new.report_id, 'Your report was resolved. See the proof photo.');
  end if;
  return new;
end $$;

-- Gives a report to a worker, or swaps one worker for another. p_current is the worker being replaced
-- (null when nobody is on the job yet): if the crew changed meanwhile, nothing changes and the admin is told.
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

-- Adds a worker to a job that already has one. The assignment triggers check the city and notify the worker.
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

commit;
