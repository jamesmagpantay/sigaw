-- Migration 008: everyone sees the hazards, only the LGU admin sees who reported them.
-- Run once in the Supabase SQL Editor, AFTER the matching app version is published. Safe to re-run. No data is changed.
-- It replaces migration 007, so it does not matter whether 007 was run.

-- True when the signed-in person filed this report or joined it with a follow-up.
-- Security definer, so policies on report and report_entry can use it without checking each other in circles.
create or replace function is_my_report(p_report uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from report where report_id = p_report and user_id = auth.uid())
      or exists (select 1 from report_entry where report_id = p_report and user_id = auth.uid())
$$;
revoke execute on function is_my_report(uuid) from public, anon;
grant execute on function is_my_report(uuid) to authenticated, service_role;

-- Names and emails: your own, or all of them for the admin.
drop policy if exists user_read on app_user;
create policy user_read on app_user for select to authenticated using (user_id = auth.uid() or app_role() = 'admin');

-- The names (never emails) of workers on the caller's own reports.
create or replace function my_report_workers() returns table (user_id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select distinct u.user_id, u.full_name
  from assignment a join app_user u on u.user_id = a.worker_id
  where a.replaced_at is null and is_my_report(a.report_id)
$$;
revoke execute on function my_report_workers() from public, anon;
grant execute on function my_report_workers() to authenticated, service_role;

-- Full report rows carry the reporter's id, so citizens read only their own directly. Everyone else's come
-- through reports_in_viewport() below, without it.
drop policy if exists report_read on report;
create policy report_read on report for select to authenticated
  using (user_id = auth.uid() or app_role() in ('worker', 'admin') or is_my_report(report_id));
drop policy if exists entry_read on report_entry;
create policy entry_read on report_entry for select to authenticated
  using (user_id = auth.uid() or app_role() in ('worker', 'admin') or is_my_report(report_id));
drop policy if exists asg_read on assignment;
create policy asg_read on assignment for select to authenticated
  using (worker_id = auth.uid() or app_role() = 'admin' or is_my_report(report_id));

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
