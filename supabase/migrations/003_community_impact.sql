-- Migration 003: community-driven impact. Run once in the Supabase SQL Editor on an existing project (after 001 and 002).
-- Safe to re-run. Removes the unused AI-triage columns (they only held model output, no citizen data).

-- 1. Where each neighbor was when they added to a thread.
alter table report_entry add column if not exists reach_lat double precision check (reach_lat between -90 and 90);
alter table report_entry add column if not exists reach_lng double precision check (reach_lng between -180 and 180);

-- 2. submit_report now accepts the reporter's location.
drop function if exists submit_report(uuid, text, double precision, double precision);
create or replace function submit_report(
  p_category uuid, p_description text, p_lat double precision, p_lng double precision,
  p_reach_lat double precision default null, p_reach_lng double precision default null)
returns table (out_report_id uuid, out_entry_id uuid, out_merged boolean)
language plpgsql security definer set search_path = public as $$
declare
  me         uuid := auth.uid();
  here       geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  parent_id  uuid;
  parent_pt  geography;
  new_entry  uuid;
  new_report uuid;
  r_lat      double precision;
  r_lng      double precision;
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
    select st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography into parent_pt from report r where r.report_id = parent_id;
    -- The impact stretches to where the reporter is, but only if they are within 500 m of the hazard.
    if p_reach_lat is not null and p_reach_lng is not null
       and st_dwithin(parent_pt, st_setsrid(st_makepoint(p_reach_lng, p_reach_lat), 4326)::geography, 500) then
      r_lat := p_reach_lat; r_lng := p_reach_lng;
    end if;
    insert into report_entry (report_id, user_id, description, reach_lat, reach_lng)
      values (parent_id, me, p_description, r_lat, r_lng) returning entry_id into new_entry;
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
grant execute on function submit_report(uuid, text, double precision, double precision, double precision, double precision) to authenticated;

-- 3. Impact zone geometry (ST_Buffer).
-- Impact zone of a report as a polygon: the hazard patch plus a corridor to every neighbor who reported from elsewhere.
-- The web app draws the same footprint as a smooth heat surface (it also follows streets).
create or replace function impact_zone(p_report_id uuid) returns geometry
language sql stable security invoker as
$$
  with r as (select longitude, latitude from report where report_id = p_report_id),
  parts as (
    select st_buffer(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326)::geography, 38)::geometry as g from r
    union all
    select st_buffer(st_makeline(st_setsrid(st_makepoint(r.longitude, r.latitude), 4326),
                                 st_setsrid(st_makepoint(e.reach_lng, e.reach_lat), 4326))::geography, 20)::geometry
    from r, report_entry e where e.report_id = p_report_id and e.reach_lat is not null and e.reach_lng is not null
  )
  select st_union(g) from parts
$$;
grant execute on function impact_zone(uuid) to authenticated, service_role;

-- 4. Remove the AI triage fields.
alter table report drop column if exists hazard_domain;
alter table report drop column if exists ai_tier;
alter table report drop column if exists ai_radius_m;
alter table report drop column if exists ai_summary;
alter table report drop column if exists ai_is_consistent;
alter table report drop column if exists ai_model;
alter table report drop column if exists ai_at;
