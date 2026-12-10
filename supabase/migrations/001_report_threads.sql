-- Migration: duplicate report threads (run once in the Supabase SQL Editor on an existing project).
-- Safe to re-run. Does not delete data. Do NOT run schema.sql on a project you want to keep.

alter table report add column if not exists report_count integer not null default 1 check (report_count >= 1);
alter table report add column if not exists severity_tier smallint not null default 1 check (severity_tier between 1 and 3);
alter table report add column if not exists impact_radius_m integer not null default 25;

create table if not exists report_entry (
  entry_id    uuid primary key default gen_random_uuid(),
  report_id   uuid not null references report(report_id) on delete cascade,
  user_id     uuid not null references app_user(user_id),
  description text not null,
  created_at  timestamptz not null default now()
);
create index if not exists report_entry_report_id_idx on report_entry (report_id);

alter table report_photo add column if not exists entry_id uuid references report_entry(entry_id) on delete cascade;

alter table report_entry enable row level security;
drop policy if exists entry_read on report_entry;
create policy entry_read on report_entry for select to authenticated using (true);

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
create or replace function submit_report(p_category uuid, p_description text, p_lat double precision, p_lng double precision)
returns table (out_report_id uuid, out_entry_id uuid, out_merged boolean)
language plpgsql security definer set search_path = public as $$
declare
  me         uuid := auth.uid();
  here       geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  parent_id  uuid;
  new_entry  uuid;
  new_report uuid;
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
    insert into report_entry (report_id, user_id, description)
      values (parent_id, me, p_description) returning entry_id into new_entry;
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

do $$ begin
  alter publication supabase_realtime add table report_entry;
exception when duplicate_object then null;
end $$;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
