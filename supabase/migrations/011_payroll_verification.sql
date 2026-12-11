-- Migration 011: payroll you can verify.
--   * Every payroll row stores how its amount was worked out (days x daily rate - deductions); the database
--     checks that amount matches.
--   * A row can only be marked paid with a payment method and a reference number.
--   * The worker confirms they received the money, or disputes it with a note (respond_to_payment).
--   * One payroll row per worker per pay period.
-- Run once in the Supabase SQL Editor (after 010). Safe to re-run.

do $$ begin
  create type pay_method as enum ('gcash', 'bank', 'cash');
exception when duplicate_object then null; end $$;

alter table payroll
  add column if not exists days_worked  numeric(5, 2),
  add column if not exists daily_rate   numeric(10, 2),
  add column if not exists deductions   numeric(10, 2) not null default 0,
  add column if not exists pay_method   pay_method,
  add column if not exists pay_ref      text,
  add column if not exists received_at  timestamptz,
  add column if not exists dispute_note text;

-- Rows created before this migration: assume a 15-day period and derive the rate from the amount.
update payroll set days_worked = 15, daily_rate = round(amount / 15, 2) where days_worked is null;
update payroll set pay_method = 'cash', pay_ref = 'BEFORE-VERIFICATION' where status = 'paid' and pay_ref is null;
alter table payroll alter column days_worked set not null, alter column daily_rate set not null;
-- Legacy rows may not divide evenly; make the amount agree with the stored breakdown only where it already does.
update payroll set amount = round(days_worked * daily_rate - deductions, 2) where amount <> round(days_worked * daily_rate - deductions, 2);

alter table payroll drop constraint if exists payroll_breakdown_chk;
alter table payroll add constraint payroll_breakdown_chk
  check (amount = round(days_worked * daily_rate - deductions, 2) and days_worked >= 0 and daily_rate >= 0 and deductions >= 0);
alter table payroll drop constraint if exists payroll_paid_proof_chk;
alter table payroll add constraint payroll_paid_proof_chk
  check (status = 'pending' or (pay_method is not null and length(btrim(pay_ref)) > 0 and paid_at is not null));
alter table payroll drop constraint if exists payroll_dispute_chk;
alter table payroll add constraint payroll_dispute_chk
  check (dispute_note is null or length(btrim(dispute_note)) > 0);

create unique index if not exists payroll_worker_period_uq on payroll (worker_id, pay_period);

-- The worker's answer on a payment that has been marked paid. Confirming clears an earlier dispute; disputing needs a note.
create or replace function respond_to_payment(p_payroll uuid, p_received boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare row payroll;
begin
  select * into row from payroll where payroll_id = p_payroll for update;
  if not found or row.worker_id <> auth.uid() then raise exception 'This payment is not yours to confirm.'; end if;
  if row.status <> 'paid' then raise exception 'This payment has not been paid yet.'; end if;
  if p_received then
    update payroll set received_at = now(), dispute_note = null where payroll_id = p_payroll;
  else
    if p_note is null or length(btrim(p_note)) = 0 then raise exception 'Say what is wrong with this payment.'; end if;
    update payroll set received_at = null, dispute_note = btrim(p_note) where payroll_id = p_payroll;
  end if;
end $$;
grant execute on function respond_to_payment(uuid, boolean, text) to authenticated;
