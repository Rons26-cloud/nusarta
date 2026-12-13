-- ============================================================
-- NUSARTA — ONE-CLICK FULL SUPABASE UPGRADE (v2.0 + Security Hardening)
--
-- Cara pakai:
--   1. Buka https://supabase.com/dashboard/project/ogdccbbwfktrvhnkorvt/sql/new
--   2. Salin seluruh isi file ini dan tempel ke SQL Editor.
--   3. Klik tombol RUN (100% idempotent — aman dijalankan berulang kali).
-- ============================================================

-- PART A: CYBERSECURITY HARDENING
drop policy if exists "budgets_all_own" on public.budgets;
create policy "budgets_all_own" on public.budgets
  for all
  using (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  )
  with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

create or replace function public.guard_notifications_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if row(new.id, new.user_id, new.type, new.title, new.body, new.data, new.created_at)
       is distinct from
       row(old.id, old.user_id, old.type, old.title, old.body, old.data, old.created_at) then
      raise exception 'notifications_only_is_read_mutable' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_notifications_update on public.notifications;
create trigger guard_notifications_update
  before update on public.notifications
  for each row execute function public.guard_notifications_update();

drop policy if exists "feature_flags_select" on public.feature_flags;
create policy "feature_flags_select" on public.feature_flags
  for select to authenticated using (true);

drop policy if exists "institutions_select_active" on public.institutions;
create policy "institutions_select_active" on public.institutions
  for select to authenticated using (is_active = true);

revoke all on public.feature_flags from anon;
revoke all on public.institutions from anon;

-- PART B: FULL SYSTEM v2.0 (Recurring, Goals Cover, Auto-Notif Logs, Google OAuth, Security Center)
alter table public.transactions
  add column if not exists title text,
  add column if not exists is_recurring boolean not null default false,
  add column if not exists recurring_interval text,
  add column if not exists next_occurrence_at timestamptz,
  add column if not exists notification_hash text;

do $$ begin
  alter table public.transactions
    add constraint transactions_recurring_interval_chk
    check (
      recurring_interval is null
      or recurring_interval in ('daily', 'weekly', 'monthly', 'yearly')
    );
exception when duplicate_object then null; end $$;

create unique index if not exists transactions_user_notif_hash_uniq
  on public.transactions (user_id, notification_hash)
  where notification_hash is not null;

alter table public.financial_goals
  add column if not exists cover_icon text not null default 'target',
  add column if not exists notes text;

create table if not exists public.notification_capture_logs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  account_id         uuid references public.accounts(id) on delete set null,
  transaction_id     uuid references public.transactions(id) on delete set null,
  institution        text not null,
  kind               text not null check (kind in ('income', 'expense')),
  amount             numeric(18, 2) not null check (amount > 0),
  suggested_category text,
  title              text not null,
  detected_balance   numeric(18, 2),
  notification_hash  text,
  recorded_at        timestamptz not null default now()
);

create index if not exists notification_capture_logs_user_idx
  on public.notification_capture_logs (user_id, recorded_at desc);

alter table public.notification_capture_logs enable row level security;

drop policy if exists "notif_capture_logs_own" on public.notification_capture_logs;
create policy "notif_capture_logs_own" on public.notification_capture_logs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists auth_provider text not null default 'email';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
  v_avatar_url   text;
  v_provider     text;
begin
  v_display_name := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, ''), '@', 1)
  )), '');

  v_avatar_url := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture',
    ''
  )), '');

  v_provider := coalesce(
    nullif(trim(new.raw_app_meta_data ->> 'provider'), ''),
    'email'
  );

  insert into public.profiles (id, email, display_name, avatar_url, auth_provider)
  values (new.id, new.email, v_display_name, v_avatar_url, v_provider)
  on conflict (id) do update
    set email         = coalesce(excluded.email, public.profiles.email),
        display_name  = coalesce(public.profiles.display_name, excluded.display_name),
        avatar_url    = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        auth_provider = coalesce(excluded.auth_provider, public.profiles.auth_provider);

  insert into public.app_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  perform public.seed_default_categories(new.id);

  insert into public.security_events (user_id, event_category, event_type, severity, metadata)
  values (
    new.id,
    'auth',
    case when v_provider = 'google' then 'google_login' else 'account_created' end,
    0,
    jsonb_build_object('provider', v_provider)
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists "security_events_select_own" on public.security_events;
create policy "security_events_select_own" on public.security_events
  for select to authenticated
  using (auth.uid() = user_id);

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
    when p_event_type in ('login_success', 'google_login', 'logout', 'password_reset') then 'auth'::event_category
    else 'security'::event_category
  end;

  v_severity := case
    when p_event_type = 'pin_failed' then 2
    when p_event_type in ('new_device', 'password_reset', 'pin_changed') then 1
    else 0
  end;

  insert into public.security_events (user_id, event_category, event_type, severity, metadata)
  values (v_uid, v_category, p_event_type, v_severity, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke all on function public.log_security_event(text, jsonb) from public;
grant execute on function public.log_security_event(text, jsonb) to authenticated;

insert into public.institutions (code, name, institution_type, is_active, provider_support)
values
  ('blu',      'blu by BCA Digital', 'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('jenius',   'Jenius (SMBC)',      'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('allobank', 'Allo Bank',          'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('flip',     'Flip',               'ewallet', true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb)
on conflict (code) do nothing;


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



-- ============================================================
-- NUSARTA — Device & Geo-Region Login / Registration Tracking
-- Migration: 20261213000002_device_region_tracking.sql
--
-- Extends `public.devices` so users can inspect every device & region
-- (city, province, country, timezone, masked IP) where their account
-- registered or logged in, plus revoke/remove unfamiliar devices.
-- ============================================================

alter table public.devices
  add column if not exists os_version text,
  add column if not exists browser_name text,
  add column if not exists location_city text,
  add column if not exists location_region text,
  add column if not exists location_country text,
  add column if not exists location_label text,
  add column if not exists timezone text,
  add column if not exists ip_masked text,
  add column if not exists first_action text not null default 'login',
  add column if not exists first_seen_at timestamptz not null default now(),
  add column if not exists login_count integer not null default 1;

do $$ begin
  alter table public.devices
    add constraint devices_first_action_chk
    check (first_action in ('register', 'login'));
exception when duplicate_object then null; end $$;

-- Ensure users can also delete/remove old devices from their own account
drop policy if exists "devices_delete_own" on public.devices;
create policy "devices_delete_own" on public.devices
  for delete to authenticated
  using (auth.uid() = user_id);

