-- Migration 012: QA hardening.
--   * A worker can only move a report from assigned to in_progress by hand; nothing else on a report can be edited
--     from the browser except by the LGU admin. Resolving still happens through the assignment trigger.
--   * Citizens file reports only through submit_report(), which now stores the photos in the same transaction.
--   * Photos are attached by submit_report() or the admin; notifications can only be marked read.
--   * Uploads go to the signed-in person's own folder, as JPEG/PNG/WebP up to 5 MB.
--   * People who joined a thread with a follow-up are told when it is assigned and resolved.
--   * The LGU can take a stuck worker off a job (remove_report_worker).
-- Run once in the Supabase SQL Editor (after 011). Safe to re-run. No rows are changed.

begin;

-- ---------------------------------------------------------------- report: no direct inserts, guarded updates
drop policy if exists report_insert on report;   -- submit_report() is security definer and does not need it

create or replace function guard_report_update() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Only edits made straight from the browser (role "authenticated") are checked. Functions and triggers run as the owner.
  if current_user is distinct from 'authenticated' or app_role() = 'admin' then return new; end if;
  if (new.report_id, new.user_id, new.category_id, new.area_id, new.description, new.latitude, new.longitude,
      new.created_at, new.report_count, new.severity_tier, new.impact_radius_m)
     is distinct from
     (old.report_id, old.user_id, old.category_id, old.area_id, old.description, old.latitude, old.longitude,
      old.created_at, old.report_count, old.severity_tier, old.impact_radius_m) then
    raise exception 'Only the LGU admin can change the details of a report.';
  end if;
  if new.status is distinct from old.status and not (old.status = 'assigned' and new.status = 'in_progress') then
    raise exception 'A worker can only start work on an assigned report. Resolving needs the proof photo.';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_report_update on report;
create trigger trg_guard_report_update before update on report
  for each row execute function guard_report_update();

-- ---------------------------------------------------------------- photos and notifications
drop policy if exists photo_insert on report_photo;
create policy photo_insert on report_photo for insert to authenticated with check (app_role() = 'admin');

-- A person may mark their notifications read, not rewrite them.
revoke update on notification from authenticated;
grant update (is_read) on notification to authenticated;

-- ---------------------------------------------------------------- storage
update storage.buckets
   set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'report-photos';

drop policy if exists photos_auth_write on storage.objects;
create policy photos_auth_write on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- submit_report with photos, in one transaction
drop function if exists submit_report(uuid, text, double precision, double precision);
create or replace function submit_report(p_category uuid, p_description text, p_lat double precision, p_lng double precision, p_photos text[] default '{}')
returns table (out_report_id uuid, out_entry_id uuid, out_merged boolean)
language plpgsql security definer set search_path = public as $$
declare
  me         uuid := auth.uid();
  here       geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  parent_id  uuid;
  new_entry  uuid;
  new_report uuid;
  url        text;
begin
  if me is null then raise exception 'Sign in to report a hazard'; end if;
  if coalesce(array_length(p_photos, 1), 0) > 4 then raise exception 'A report can have at most 4 photos.'; end if;
  -- Photos must be files this person uploaded to the report-photos bucket.
  foreach url in array p_photos loop
    if url !~ ('/storage/v1/object/public/report-photos/' || me::text || '/') then raise exception 'That photo was not uploaded by you.'; end if;
  end loop;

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
    foreach url in array p_photos loop
      insert into report_photo (report_id, entry_id, image_url) values (parent_id, new_entry, url);
    end loop;
    return query select parent_id, new_entry, true;
    return;
  end if;

  insert into report (user_id, category_id, description, latitude, longitude)
    values (me, p_category, p_description, p_lat, p_lng) returning report_id into new_report;
  foreach url in array p_photos loop
    insert into report_photo (report_id, entry_id, image_url) values (new_report, null, url);
  end loop;
  return query select new_report, null::uuid, false;
end $$;
grant execute on function submit_report(uuid, text, double precision, double precision, text[]) to authenticated;

-- ---------------------------------------------------------------- tell everyone who is on the thread
create or replace function on_assignment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update report set status = 'assigned' where report_id = new.report_id and status = 'pending';
  if found then
    insert into notification (user_id, report_id, message)
      select distinct u, new.report_id, 'A worker has been assigned to your report.'
      from (select user_id as u from report where report_id = new.report_id
            union select user_id from report_entry where report_id = new.report_id) people;
  end if;
  if new.worker_id is distinct from auth.uid() then
    insert into notification (user_id, report_id, message)
      values (new.worker_id, new.report_id, 'You have a new assignment.');
  end if;
  return new;
end $$;

-- The report is resolved, and everyone on the thread told, once nobody on the job is still working.
create or replace function finish_report_if_done(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from assignment where report_id = p_report and replaced_at is null and resolved_at is not null)
     and not exists (select 1 from assignment where report_id = p_report and replaced_at is null and resolved_at is null)
     and exists (select 1 from report where report_id = p_report and status <> 'resolved') then
    update report set status = 'resolved' where report_id = p_report;
    insert into notification (user_id, report_id, message)
      select distinct u, p_report, 'Your report was resolved. See the proof photo.'
      from (select user_id as u from report where report_id = p_report
            union select user_id from report_entry where report_id = p_report) people;
  end if;
end $$;
revoke execute on function finish_report_if_done(uuid) from public, anon, authenticated;

create or replace function on_assignment_resolved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.resolved_at is not null and old.resolved_at is null then perform finish_report_if_done(new.report_id); end if;
  return new;
end $$;

-- ---------------------------------------------------------------- the LGU takes a worker off a job
-- If that leaves nobody, the report goes back to pending. If everyone left has finished, it is resolved.
create or replace function remove_report_worker(p_report uuid, p_worker uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep    report;
  gone   assignment;
  active int;
begin
  if app_role() is distinct from 'admin' then raise exception 'Only the LGU admin can take a worker off a job.'; end if;
  select * into rep from report where report_id = p_report for update;
  if not found then raise exception 'This report no longer exists.'; end if;
  if rep.status = 'resolved' then raise exception 'This report has already been resolved.'; end if;
  select * into gone from assignment where report_id = p_report and worker_id = p_worker and replaced_at is null;
  if not found then raise exception 'That worker is no longer on this job. Nothing was changed.'; end if;
  if gone.resolved_at is not null then raise exception 'That worker has already finished their part, so it stays on record.'; end if;

  update assignment set replaced_at = now() where assignment_id = gone.assignment_id;
  insert into notification (user_id, report_id, message) values (p_worker, p_report, 'You were taken off one of your jobs.');
  select count(*) into active from assignment where report_id = p_report and replaced_at is null;
  if active = 0 then
    update report set status = 'pending' where report_id = p_report;
  else
    perform finish_report_if_done(p_report);
  end if;
end $$;
revoke execute on function remove_report_worker(uuid, uuid) from public, anon;
grant execute on function remove_report_worker(uuid, uuid) to authenticated;

commit;
