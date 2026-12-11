-- Migration 003: remove the AI triage fields and the reporter-reach experiment. Run once in the Supabase SQL Editor (after 001 and 002).
-- Safe to re-run. Nothing here touches citizen reports, photos or accounts: the dropped columns only held model output or reach points.

-- 1. Back to the 4-argument submit_report (merges same-category reports within 50 m).
drop function if exists submit_report(uuid, text, double precision, double precision, double precision, double precision);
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
grant execute on function submit_report(uuid, text, double precision, double precision) to authenticated;

-- 2. Reach points and the reach-based impact geometry are no longer used.
drop function if exists impact_zone(uuid);
alter table report_entry drop column if exists reach_lat;
alter table report_entry drop column if exists reach_lng;

-- 3. AI triage fields.
alter table report drop column if exists hazard_domain;
alter table report drop column if exists ai_tier;
alter table report drop column if exists ai_radius_m;
alter table report drop column if exists ai_summary;
alter table report drop column if exists ai_is_consistent;
alter table report drop column if exists ai_model;
alter table report drop column if exists ai_at;
