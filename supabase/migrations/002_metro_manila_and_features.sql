-- Migration 002: Metro Manila expansion and features. Run once in the Supabase SQL Editor on an existing project.
-- Safe to re-run. Does not delete data. Do NOT run schema.sql on a project you want to keep.
-- After running it, re-run the seed (npm run seed) to add the new Metro Manila demo zones and workers.

-- AI triage fields and impact zones.
alter table report add column if not exists hazard_domain text not null default 'land' check (hazard_domain in ('land', 'water', 'critical'));
alter table report add column if not exists ai_tier smallint check (ai_tier between 1 and 3);
alter table report add column if not exists ai_radius_m integer check (ai_radius_m between 25 and 150);
alter table report add column if not exists ai_summary text;
alter table report add column if not exists ai_is_consistent boolean;
alter table report add column if not exists ai_model text;
alter table report add column if not exists ai_at timestamptz;

-- Reports inside a map viewport, so the map loads only what it shows.
-- && against ST_MakeEnvelope is answered by the gist index below. Runs with the caller's rights (RLS applies).
create index if not exists report_location_gix on report using gist (st_setsrid(st_makepoint(longitude, latitude), 4326));

create or replace function reports_in_viewport(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_status report_status[] default null, p_area uuid default null
) returns setof report
language sql stable security invoker as
$$
  select r.* from report r
  where st_setsrid(st_makepoint(r.longitude, r.latitude), 4326) && st_makeenvelope(p_west, p_south, p_east, p_north, 4326)
    and (p_status is null or r.status = any(p_status))
    and (p_area is null or r.area_id = p_area)
$$;
grant execute on function reports_in_viewport(double precision, double precision, double precision, double precision, report_status[], uuid) to authenticated, service_role;

-- Impact zone of a report as a polygon (meters-accurate buffer). The web app draws the same circle with Turf.js.
create or replace function impact_zone(p_report_id uuid) returns geometry
language sql stable security invoker as
$$
  select st_buffer(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography,
                   least(150, greatest(r.impact_radius_m, coalesce(r.ai_radius_m, 0))))::geometry
  from report r where r.report_id = p_report_id
$$;
grant execute on function impact_zone(uuid) to authenticated, service_role;
