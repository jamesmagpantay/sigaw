-- Migration 005: send live updates for every table the app listens to. Run once in the Supabase SQL Editor.
-- Safe to re-run. No data is changed. Row level security still decides who receives what.
do $$
declare t text;
begin
  foreach t in array array['report', 'report_entry', 'assignment', 'notification'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Should list all four tables.
select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by 1;
