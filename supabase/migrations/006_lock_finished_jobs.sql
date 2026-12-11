-- Migration 006: a finished job is a record, so the worker can no longer change it. Run once in the Supabase SQL Editor.
-- Safe to re-run. No data is changed. Admins can still correct a record.
drop policy if exists asg_update on assignment;
create policy asg_update on assignment for update to authenticated
  using ((worker_id = auth.uid() and replaced_at is null and resolved_at is null) or app_role() = 'admin')
  -- The row after the change may be resolved (that is how a job is finished), but it stays this worker's.
  with check ((worker_id = auth.uid() and replaced_at is null) or app_role() = 'admin');

drop policy if exists report_update on report;
create policy report_update on report for update to authenticated
  using (app_role() = 'admin'
         or exists (select 1 from assignment a where a.report_id = report.report_id and a.worker_id = auth.uid() and a.replaced_at is null and a.resolved_at is null));
