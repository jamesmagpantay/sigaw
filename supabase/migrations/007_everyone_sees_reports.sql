-- Migration 007: citizens see every report on the map, not only their own and those in their area.
-- Run once in the Supabase SQL Editor. Safe to re-run. No data is changed, and who can edit a report stays the same.
drop policy if exists report_read on report;
create policy report_read on report for select to authenticated using (true);
