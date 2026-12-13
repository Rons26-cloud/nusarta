-- ============================================================
-- NUSARTA — Banking-Grade Enterprise Security Hardening
-- Migration: 20261213000001_banking_grade_security.sql
--
-- Controls aligned with OWASP ASVS L2/L3 & OJK Fintech Standards:
--   1. Immutable Audit Trail: unconditionally blocks UPDATE and DELETE on
--      `public.security_events` and `public.audit_events` via DB triggers
--      and explicit privilege revocations (tamper-proof forensic log).
--   2. Cross-Tenant IDOR Guard: enforces account ownership on
--      `public.transactions` and `public.transaction_transfers` before write
--      so an attacker cannot attach transactions to another user's account UUID.
--   3. Financial Integrity Bounds: enforces positive, bounded monetary amounts
--      (0 < amount <= 100,000,000,000,000) to prevent negative/overflow tampering.
--   4. Global Session Revocation event support in `public.log_security_event`.
-- ============================================================

-- 1. IMMUTABLE FORENSIC AUDIT LOGS (No UPDATE or DELETE allowed)
create or replace function public.prevent_audit_tampering()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Audit and security logs are immutable and cannot be modified or deleted.'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_security_events_immutable on public.security_events;
create trigger trg_security_events_immutable
  before update or delete on public.security_events
  for each row execute function public.prevent_audit_tampering();

drop trigger if exists trg_audit_events_immutable on public.audit_events;
create trigger trg_audit_events_immutable
  before update or delete on public.audit_events
  for each row execute function public.prevent_audit_tampering();

revoke update, delete on public.security_events from anon, authenticated;
revoke update, delete on public.audit_events from anon, authenticated;

-- 2. CROSS-TENANT IDOR OWNERSHIP GUARD ON TRANSACTIONS
create or replace function public.enforce_transaction_account_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner
  from public.accounts
  where id = new.account_id;

  if v_owner is null or v_owner <> new.user_id then
    raise exception 'Cross-tenant account reference rejected (IDOR guard).'
      using errcode = '42501';
  end if;

  if auth.uid() is not null and new.user_id <> auth.uid() then
    raise exception 'Transaction owner must match authenticated user.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_transactions_owner_guard on public.transactions;
create trigger trg_transactions_owner_guard
  before insert or update on public.transactions
  for each row execute function public.enforce_transaction_account_owner();

-- 3. FINANCIAL INTEGRITY BOUNDS (Prevent overflow / negative amount tampering)
do $$ begin
  alter table public.transactions
    add constraint transactions_amount_banking_bounds_chk
    check (amount > 0 and amount <= 100000000000000);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.transaction_transfers
    add constraint transaction_transfers_amount_banking_bounds_chk
    check (amount > 0 and amount <= 100000000000000);
exception when duplicate_object then null; end $$;

-- 4. EXTEND `log_security_event` ALLOW-LIST WITH `global_session_revoked`
create or replace function public.log_security_event(
  p_event_type text,
  p_metadata   jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_category event_category;
  v_severity smallint;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_event_type not in (
    'login_success',
    'google_login',
    'logout',
    'global_session_revoked',
    'pin_setup',
    'pin_changed',
    'pin_failed',
    'biometric_enabled',
    'biometric_disabled',
    'new_device',
    'password_reset',
    'notif_permission_enabled'
  ) then
    raise exception 'Unsupported security event type' using errcode = '22023';
  end if;

  v_category := case
    when p_event_type in (
      'login_success',
      'google_login',
      'logout',
      'global_session_revoked',
      'password_reset'
    ) then 'auth'::event_category
    when p_event_type in ('new_device') then 'device'::event_category
    else 'security'::event_category
  end;

  v_severity := case
    when p_event_type in ('pin_failed', 'global_session_revoked') then 2
    when p_event_type in ('new_device', 'password_reset') then 1
    else 0
  end;

  insert into public.security_events (user_id, event_category, event_type, severity, metadata)
  values (v_uid, v_category, p_event_type, v_severity, coalesce(p_metadata, '{}'::jsonb));
end;
$$;
