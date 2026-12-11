-- Migration 010: deleting a report.
--   * The LGU admin can delete any report.
--   * A citizen can delete their own report while it is still pending, nobody is assigned, and nobody else has
--     joined it with a follow-up.
-- Photos, follow-ups, assignments and notifications go with it (foreign keys cascade); alerts that mention the report
-- stay, without the link. Run once in the Supabase SQL Editor (after 009). Safe to re-run. No rows are changed.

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
