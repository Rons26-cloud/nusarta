-- ============================================================================
-- NUSARTA ENTERPRISE — ALL-IN-ONE UPGRADE MIGRATION BUNDLE (17 MIGRATIONS)
-- Target Supabase Project : NUSARTA (ogdccbbwfktrvhnkorvt)
-- Safe / Non-Destructive  : 100% Additive & Idempotent (Safe to re-run)
-- Total Migrations        : 17 files (20261212000001 .. 20261227000001)
-- How to Run              : Paste entire file into Supabase SQL Editor -> Run
-- ============================================================================
--   1. 20261212000001_web_app_ready.sql
--   2. 20261212000002_security_hardening.sql
--   3. 20261212000003_full_system_v2.sql
--   4. 20261213000001_banking_grade_security.sql
--   5. 20261213000002_device_region_tracking.sql
--   6. 20261219000001_debts_and_recurring.sql
--   7. 20261219000002_wealth_calendar_receipts_rpc.sql
--   8. 20261219000003_enterprise_security_tier1.sql
--   9. 20261219000004_business_umkm_shared_wallets.sql
--   10. 20261219000005_global_locale_currency.sql
--   11. 20261219000006_pro_features_suite.sql
--   12. 20261220000001_profile_avatar_username.sql
--   13. 20261226000001_enterprise_workspaces_rbac.sql
--   14. 20261226000002_enterprise_accounting_engine.sql
--   15. 20261226000003_enterprise_erp_family_tax.sql
--   16. 20261226000004_enterprise_nusarta_connect.sql
--   17. 20261227000001_google_sheets_sync.sql
-- ============================================================================

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261212000001_web_app_ready.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA — Web & Multi-Platform Public Readiness Migration
--
-- Idempotent migration that can be run safely on top of 001..010:
--   1. Hardens `seed_default_categories(p_user_id)` so authenticated
--      callers can only seed their own categories (`auth.uid()`).
--   2. Enhances `handle_new_user()` trigger to persist `display_name`
--      from signup metadata and auto-seed default categories for
--      every new Web or Android user.
--   3. Ensures `seed_default_categories` is granted to `authenticated`.
-- ============================================================

create or replace function public.seed_default_categories(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
begin
  -- Allow database trigger / service role (v_caller is null) or self-only.
  if v_caller is not null and v_caller <> p_user_id then
    raise exception 'Forbidden: cannot seed categories for another user'
      using errcode = 'NUSA1';
  end if;

  insert into public.categories (user_id, name, kind, icon, color, is_default) values
    (p_user_id, 'Gaji',                 'income',  'salary',     '#0B6E4F', true),
    (p_user_id, 'Bisnis & Usaha',       'income',  'briefcase',  '#10A474', true),
    (p_user_id, 'Bonus & Hadiah',       'income',  'gift',       '#C7A24A', true),
    (p_user_id, 'Pemasukan Lainnya',    'income',  'plus',       '#5A6B66', true),
    (p_user_id, 'Makanan & Minuman',    'expense', 'restaurant', '#C0392B', true),
    (p_user_id, 'Transportasi',         'expense', 'car',        '#2980B9', true),
    (p_user_id, 'Belanja',              'expense', 'bag',        '#8E44AD', true),
    (p_user_id, 'Tagihan & Utilitas',   'expense', 'zap',        '#F39C12', true),
    (p_user_id, 'Tempat Tinggal',       'expense', 'home',       '#0B6E4F', true),
    (p_user_id, 'Kesehatan',            'expense', 'heart',      '#E74C3C', true),
    (p_user_id, 'Pendidikan',           'expense', 'book',       '#16A085', true),
    (p_user_id, 'Hiburan',              'expense', 'film',       '#9B59B6', true),
    (p_user_id, 'Langganan',            'expense', 'repeat',     '#7F8C8D', true),
    (p_user_id, 'Pengeluaran Lainnya',  'expense', 'ellipsis',   '#5A6B66', true)
  on conflict (user_id, name) do nothing;
end;
$$;

revoke all on function public.seed_default_categories(uuid) from public;
grant execute on function public.seed_default_categories(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
begin
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');

  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, v_display_name)
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  insert into public.app_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  perform public.seed_default_categories(new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261212000001_web_app_ready.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261212000002_security_hardening.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA — Cybersecurity Hardening Migration
--
-- Idempotent migration safe to run on top of 001..20261212000001:
--   1. Hardens `budgets` RLS policy to verify `category_id` ownership
--      (matches `transactions` ownership checks from migration 003).
--   2. Restricts client UPDATE on `notifications` to `is_read` only,
--      preventing forged notification titles/bodies/types.
--   3. Restricts `feature_flags` and `institutions` SELECT policies
--      to `authenticated` users only (prevents anonymous enumeration).
-- ============================================================

-- 1. BUDGETS — verify category ownership on read/write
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

-- 2. NOTIFICATIONS — authenticated users may only toggle `is_read`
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

-- 3. FEATURE FLAGS & INSTITUTIONS — require authenticated session
drop policy if exists "feature_flags_select" on public.feature_flags;
create policy "feature_flags_select" on public.feature_flags
  for select to authenticated using (true);

drop policy if exists "institutions_select_active" on public.institutions;
create policy "institutions_select_active" on public.institutions
  for select to authenticated using (is_active = true);

revoke all on public.feature_flags from anon;
revoke all on public.institutions from anon;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261212000002_security_hardening.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261212000003_full_system_v2.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA — Full System v2.0 Database Upgrade
--
-- Idempotent migration safe to run on top of 001..20261212000002:
--   1. Recurring transactions & bank auto-notification deduplication columns
--      on `public.transactions` (`title`, `is_recurring`, `recurring_interval`,
--      `next_occurrence_at`, `notification_hash`).
--   2. Goal cover icon & notes on `public.financial_goals`.
--   3. `public.notification_capture_logs` table with strict owner-only RLS
--      so auto-recorded bank/e-wallet notifications sync across APK & Web-APK.
--   4. Enhanced `handle_new_user()` for Email & Google OAuth sign-ins
--      (auto-extracts Google `full_name`/`name` & `avatar_url`/`picture`,
--      creates profile, app_settings, and seeds default categories).
--   5. `public.log_security_event(p_event_type, p_metadata)` SECURITY DEFINER
--      RPC + owner SELECT policy on `public.security_events` for the Security
--      Center activity feed.
--   6. Upserts additional Indonesian banks & e-wallets in `public.institutions`.
-- ============================================================

-- 1. TRANSACTIONS — recurring & notification dedupe columns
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

-- 2. FINANCIAL GOALS — cover icon & notes
alter table public.financial_goals
  add column if not exists cover_icon text not null default 'target',
  add column if not exists notes text;

-- 3. NOTIFICATION CAPTURE LOGS — cross-device audit for Read-Only Auto-Capture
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

-- 4. PROFILES & HANDLE_NEW_USER — full Google OAuth + Email support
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

-- 5. SECURITY EVENTS — safe RPC logger + owner read access for Security Center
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

-- 6. INSTITUTIONS — ensure popular Indonesian digital banks & e-wallets exist
insert into public.institutions (code, name, institution_type, is_active, provider_support)
values
  ('blu',      'blu by BCA Digital', 'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('jenius',   'Jenius (SMBC)',      'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('allobank', 'Allo Bank',          'bank',    true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb),
  ('flip',     'Flip',               'ewallet', true, '{"integration_status":"coming_soon","link_supported":false,"sync_supported":false,"transfer_supported":false}'::jsonb)
on conflict (code) do nothing;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261212000003_full_system_v2.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261213000001_banking_grade_security.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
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
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261213000001_banking_grade_security.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261213000002_device_region_tracking.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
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
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261213000002_device_region_tracking.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000001_debts_and_recurring.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Smart Finance Migration: Debts/Receivables & Recurring Schedules
-- Strictly protected by Row Level Security (auth.uid() = user_id).

CREATE TABLE IF NOT EXISTS public.debts_receivables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('receivable', 'payable')),
  person_name TEXT NOT NULL CHECK (char_length(trim(person_name)) BETWEEN 1 AND 120),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  paid_amount NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_date DATE,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'settled')),
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_debts_receivables_user_status
  ON public.debts_receivables (user_id, status, due_date);

ALTER TABLE public.debts_receivables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "debts_receivables_owner_select" ON public.debts_receivables;
CREATE POLICY "debts_receivables_owner_select" ON public.debts_receivables
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_receivables_owner_insert" ON public.debts_receivables;
CREATE POLICY "debts_receivables_owner_insert" ON public.debts_receivables
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_receivables_owner_update" ON public.debts_receivables;
CREATE POLICY "debts_receivables_owner_update" ON public.debts_receivables
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_receivables_owner_delete" ON public.debts_receivables;
CREATE POLICY "debts_receivables_owner_delete" ON public.debts_receivables
  FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.recurring_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
  next_due_date DATE NOT NULL,
  note TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_recorded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recurring_schedules_user_due
  ON public.recurring_schedules (user_id, is_active, next_due_date);

ALTER TABLE public.recurring_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recurring_schedules_owner_select" ON public.recurring_schedules;
CREATE POLICY "recurring_schedules_owner_select" ON public.recurring_schedules
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "recurring_schedules_owner_insert" ON public.recurring_schedules;
CREATE POLICY "recurring_schedules_owner_insert" ON public.recurring_schedules
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "recurring_schedules_owner_update" ON public.recurring_schedules;
CREATE POLICY "recurring_schedules_owner_update" ON public.recurring_schedules
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "recurring_schedules_owner_delete" ON public.recurring_schedules;
CREATE POLICY "recurring_schedules_owner_delete" ON public.recurring_schedules
  FOR DELETE USING (auth.uid() = user_id);
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000001_debts_and_recurring.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000002_wealth_calendar_receipts_rpc.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Wealth, Private Receipt Attachments, Soft-Delete, Server Budget Trigger & Atomic RPCs
-- Strictly enforces Row Level Security (auth.uid() = user_id) and atomic ledger integrity.

-- ============================================================================
-- 1. Portfolio Assets & Net Worth (`investments_assets`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.investments_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('gold', 'deposit', 'mutual_fund', 'stock', 'property', 'crypto', 'other')),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  institution TEXT DEFAULT '',
  units NUMERIC(18, 4) NOT NULL DEFAULT 1 CHECK (units >= 0),
  unit_label TEXT DEFAULT 'unit',
  purchase_value NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (purchase_value >= 0),
  current_value NUMERIC(18, 2) NOT NULL CHECK (current_value >= 0),
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_investments_assets_user_type
  ON public.investments_assets (user_id, asset_type, updated_at DESC);

ALTER TABLE public.investments_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "investments_assets_owner_select" ON public.investments_assets;
CREATE POLICY "investments_assets_owner_select" ON public.investments_assets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "investments_assets_owner_insert" ON public.investments_assets;
CREATE POLICY "investments_assets_owner_insert" ON public.investments_assets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "investments_assets_owner_update" ON public.investments_assets;
CREATE POLICY "investments_assets_owner_update" ON public.investments_assets
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "investments_assets_owner_delete" ON public.investments_assets;
CREATE POLICY "investments_assets_owner_delete" ON public.investments_assets
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 2. Private Receipt Storage Bucket & Transaction Attachments
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receipts',
  'receipts',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "receipts_owner_select" ON storage.objects;
CREATE POLICY "receipts_owner_select" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "receipts_owner_insert" ON storage.objects;
CREATE POLICY "receipts_owner_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "receipts_owner_delete" ON storage.objects;
CREATE POLICY "receipts_owner_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE TABLE IF NOT EXISTS public.transaction_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0 AND file_size_bytes <= 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tx_attachments_user_tx
  ON public.transaction_attachments (user_id, transaction_id);

ALTER TABLE public.transaction_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tx_attachments_owner_all" ON public.transaction_attachments;
CREATE POLICY "tx_attachments_owner_all" ON public.transaction_attachments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 3. Soft-Delete Column & High-Performance Composite Indexes on Transactions
-- ============================================================================
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_occurred_active
  ON public.transactions (user_id, occurred_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_cat_kind_occurred
  ON public.transactions (user_id, category_id, kind, occurred_at DESC)
  WHERE deleted_at IS NULL;

-- ============================================================================
-- 4. Server-Side Automatic Budget 80% / 100% Notification Trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_check_budget_alert_on_tx()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_budget RECORD;
  v_period_start TIMESTAMPTZ;
  v_spent NUMERIC(18, 2);
  v_pct INTEGER;
  v_threshold INTEGER;
  v_cat_name TEXT;
  v_title TEXT;
  v_already_exists BOOLEAN;
BEGIN
  IF NEW.kind <> 'expense' OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  FOR v_budget IN
    SELECT id, category_id, amount, period, alert_threshold
    FROM public.budgets
    WHERE user_id = NEW.user_id
      AND amount > 0
      AND (category_id IS NULL OR category_id = NEW.category_id)
  LOOP
    IF v_budget.period = 'weekly' THEN
      v_period_start := date_trunc('week', now());
    ELSIF v_budget.period = 'yearly' THEN
      v_period_start := date_trunc('year', now());
    ELSE
      v_period_start := date_trunc('month', now());
    END IF;

    SELECT COALESCE(SUM(amount), 0) INTO v_spent
    FROM public.transactions
    WHERE user_id = NEW.user_id
      AND kind = 'expense'
      AND deleted_at IS NULL
      AND occurred_at >= v_period_start
      AND (v_budget.category_id IS NULL OR category_id = v_budget.category_id);

    v_pct := ROUND((v_spent / v_budget.amount) * 100)::INTEGER;
    v_threshold := CASE
      WHEN v_budget.alert_threshold > 0 AND v_budget.alert_threshold <= 1
        THEN ROUND(v_budget.alert_threshold * 100)::INTEGER
      WHEN v_budget.alert_threshold > 1 AND v_budget.alert_threshold <= 100
        THEN ROUND(v_budget.alert_threshold)::INTEGER
      ELSE 80
    END;

    IF v_pct >= v_threshold THEN
      SELECT COALESCE(name, 'Semua Kategori') INTO v_cat_name
      FROM public.categories
      WHERE id = v_budget.category_id;
      v_cat_name := COALESCE(v_cat_name, 'Semua Kategori');

      v_title := CASE
        WHEN v_pct >= 100 THEN format('Budget %s Melebihi Batas (%s%%)', v_cat_name, v_pct)
        ELSE format('Budget %s Hampir Penuh (%s%%)', v_cat_name, v_pct)
      END;

      SELECT EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = NEW.user_id
          AND type = 'budget'
          AND title = v_title
          AND created_at >= date_trunc('day', now())
      ) INTO v_already_exists;

      IF NOT v_already_exists THEN
        INSERT INTO public.notifications (user_id, type, title, body, is_read)
        VALUES (
          NEW.user_id,
          'budget',
          v_title,
          format('Pengeluaran kategori %s telah mencapai Rp %s dari batas Rp %s.', v_cat_name, to_char(v_spent, 'FM999,999,999,990'), to_char(v_budget.amount, 'FM999,999,999,990')),
          false
        );
      END IF;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_budget_alert ON public.transactions;
CREATE TRIGGER trg_auto_budget_alert
  AFTER INSERT ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_check_budget_alert_on_tx();

-- ============================================================================
-- 5. Atomic RPCs (Anti Double-Click & Ledger Consistency)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.settle_debt_atomic(
  p_debt_id UUID,
  p_account_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_debt RECORD;
  v_remaining NUMERIC(18, 2);
  v_tx_kind TEXT;
  v_tx_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_debt
  FROM public.debts_receivables
  WHERE id = p_debt_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Catatan hutang/piutang tidak ditemukan';
  END IF;

  IF v_debt.status = 'settled' THEN
    RETURN jsonb_build_object('already_settled', true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.accounts WHERE id = p_account_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Akun tujuan tidak valid';
  END IF;

  v_remaining := GREATEST(0, v_debt.amount - v_debt.paid_amount);
  v_tx_kind := CASE WHEN v_debt.kind = 'receivable' THEN 'income' ELSE 'expense' END;

  IF v_remaining > 0 THEN
    INSERT INTO public.transactions (
      user_id, account_id, category_id, kind, source, amount, title, note, occurred_at
    ) VALUES (
      v_uid,
      p_account_id,
      NULL,
      v_tx_kind,
      'manual',
      v_remaining,
      CASE
        WHEN v_debt.kind = 'receivable' THEN 'Pelunasan Piutang · ' || v_debt.person_name
        ELSE 'Pelunasan Hutang · ' || v_debt.person_name
      END,
      COALESCE(NULLIF(v_debt.note, ''), 'Pelunasan otomatis dari NUSARTA'),
      now()
    )
    RETURNING id INTO v_tx_id;
  END IF;

  UPDATE public.debts_receivables
  SET status = 'settled',
      paid_amount = v_debt.amount,
      settled_at = now(),
      updated_at = now()
  WHERE id = p_debt_id AND user_id = v_uid;

  RETURN jsonb_build_object('settled', true, 'transaction_id', v_tx_id, 'amount', v_remaining);
END;
$$;

CREATE OR REPLACE FUNCTION public.execute_recurring_schedule_atomic(
  p_schedule_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sched RECORD;
  v_acc_id UUID;
  v_next_date DATE;
  v_tx_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_sched
  FROM public.recurring_schedules
  WHERE id = p_schedule_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jadwal berulang tidak ditemukan';
  END IF;

  v_acc_id := v_sched.account_id;
  IF v_acc_id IS NULL THEN
    SELECT id INTO v_acc_id
    FROM public.accounts
    WHERE user_id = v_uid AND is_archived = false
    ORDER BY is_primary DESC, created_at ASC
    LIMIT 1;
  END IF;

  IF v_acc_id IS NULL THEN
    RAISE EXCEPTION 'Akun keuangan aktif belum tersedia';
  END IF;

  INSERT INTO public.transactions (
    user_id, account_id, category_id, kind, source, amount, title, note, occurred_at
  ) VALUES (
    v_uid,
    v_acc_id,
    v_sched.category_id,
    v_sched.kind,
    'manual',
    v_sched.amount,
    v_sched.title,
    COALESCE(NULLIF(v_sched.note, ''), 'Transaksi berulang (' || v_sched.frequency || ')'),
    now()
  )
  RETURNING id INTO v_tx_id;

  v_next_date := CASE v_sched.frequency
    WHEN 'daily' THEN v_sched.next_due_date + INTERVAL '1 day'
    WHEN 'weekly' THEN v_sched.next_due_date + INTERVAL '7 days'
    WHEN 'yearly' THEN v_sched.next_due_date + INTERVAL '1 year'
    ELSE v_sched.next_due_date + INTERVAL '1 month'
  END::DATE;

  UPDATE public.recurring_schedules
  SET next_due_date = v_next_date,
      last_recorded_at = now(),
      updated_at = now()
  WHERE id = p_schedule_id AND user_id = v_uid;

  RETURN jsonb_build_object('recorded', true, 'transaction_id', v_tx_id, 'next_due_date', v_next_date);
END;
$$;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000002_wealth_calendar_receipts_rpc.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000003_enterprise_security_tier1.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Enterprise Tier-1 Security Migration (ISO 27001 & UU PDP Indonesia UU No. 27/2022)
-- 1. Immutable User Privacy Consent Ledger (`user_privacy_consents`)
-- 2. Strict bounds & search_path hardening on security event logging

CREATE TABLE IF NOT EXISTS public.user_privacy_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  policy_version TEXT NOT NULL CHECK (char_length(trim(policy_version)) BETWEEN 1 AND 40),
  consent_scope TEXT NOT NULL CHECK (consent_scope IN ('terms_and_privacy', 'auto_notif_readonly', 'cloud_sync', 'data_export')),
  accepted BOOLEAN NOT NULL DEFAULT true,
  device_label TEXT DEFAULT '',
  ip_masked TEXT DEFAULT '',
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_privacy_consents_owner
  ON public.user_privacy_consents (user_id, accepted_at DESC);

ALTER TABLE public.user_privacy_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "privacy_consents_owner_select" ON public.user_privacy_consents;
CREATE POLICY "privacy_consents_owner_select" ON public.user_privacy_consents
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "privacy_consents_owner_insert" ON public.user_privacy_consents;
CREATE POLICY "privacy_consents_owner_insert" ON public.user_privacy_consents
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Enforce immutability (no UPDATE / DELETE allowed by regular users) for legal UU PDP auditability.
REVOKE UPDATE, DELETE ON public.user_privacy_consents FROM authenticated;
REVOKE ALL ON public.user_privacy_consents FROM anon;

-- Harden security event logging with strict event type bounds and fixed search_path.
CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type TEXT,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_type TEXT := left(regexp_replace(coalesce(p_event_type, 'unknown'), '[^a-zA-Z0-9_.-]', '', 'g'), 64);
  v_severity TEXT := CASE
    WHEN v_clean_type IN ('impossible_travel_alert', 'global_session_revoked', 'root_detected', 'debugger_detected') THEN 'high'
    WHEN v_clean_type IN ('new_device_login', 'mfa_disabled', 'pin_reset', 'data_export_json_pdp') THEN 'medium'
    ELSE 'info'
  END;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.security_events (
    user_id,
    event_category,
    event_type,
    severity,
    metadata
  ) VALUES (
    v_uid,
    'security',
    COALESCE(NULLIF(v_clean_type, ''), 'unknown'),
    v_severity,
    COALESCE(p_metadata, '{}'::jsonb)
  );
EXCEPTION
  WHEN undefined_column THEN
    INSERT INTO public.security_events (user_id, event_category, event_type, severity)
    VALUES (v_uid, 'security', COALESCE(NULLIF(v_clean_type, ''), 'unknown'), v_severity);
END;
$$;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000003_enterprise_security_tier1.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000004_business_umkm_shared_wallets.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Mode Usaha (UMKM Profit & Loss) & Shared Family/Community Wallets
-- Protected by strict Row Level Security (owner & verified member policies).

-- ============================================================================
-- 1. UMKM Business Entries (`business_entries`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.business_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('revenue', 'cogs', 'operating_expense')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  category TEXT DEFAULT 'Umum',
  note TEXT DEFAULT '',
  occurred_on DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_entries_user_date
  ON public.business_entries (user_id, occurred_on DESC, created_at DESC);

ALTER TABLE public.business_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "business_entries_owner_all" ON public.business_entries;
CREATE POLICY "business_entries_owner_all" ON public.business_entries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 2. Shared Wallets (`shared_wallets`, `shared_wallet_members`, `shared_wallet_entries`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shared_wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
  description TEXT DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'IDR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shared_wallet_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.shared_wallets(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  member_email TEXT NOT NULL CHECK (char_length(trim(member_email)) BETWEEN 3 AND 160),
  role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'editor', 'viewer')),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (wallet_id, member_email)
);

CREATE TABLE IF NOT EXISTS public.shared_wallet_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.shared_wallets(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_name TEXT NOT NULL DEFAULT 'Anggota',
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  note TEXT DEFAULT '',
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shared_wallet_members_wallet
  ON public.shared_wallet_members (wallet_id, member_email);
CREATE INDEX IF NOT EXISTS idx_shared_wallet_entries_wallet_date
  ON public.shared_wallet_entries (wallet_id, occurred_at DESC);

ALTER TABLE public.shared_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_wallet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_wallet_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shared_wallets_member_select" ON public.shared_wallets;
CREATE POLICY "shared_wallets_member_select" ON public.shared_wallets
  FOR SELECT USING (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1 FROM public.shared_wallet_members m
      WHERE m.wallet_id = shared_wallets.id
        AND (m.user_id = auth.uid() OR lower(m.member_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
    )
  );

DROP POLICY IF EXISTS "shared_wallets_owner_modify" ON public.shared_wallets;
CREATE POLICY "shared_wallets_owner_modify" ON public.shared_wallets
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "shared_wallet_members_read" ON public.shared_wallet_members;
CREATE POLICY "shared_wallet_members_read" ON public.shared_wallet_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_members.wallet_id
        AND (
          w.owner_id = auth.uid()
          OR shared_wallet_members.user_id = auth.uid()
          OR lower(shared_wallet_members.member_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );

DROP POLICY IF EXISTS "shared_wallet_members_owner_manage" ON public.shared_wallet_members;
CREATE POLICY "shared_wallet_members_owner_manage" ON public.shared_wallet_members
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_members.wallet_id AND w.owner_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_members.wallet_id AND w.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "shared_wallet_entries_read" ON public.shared_wallet_entries;
CREATE POLICY "shared_wallet_entries_read" ON public.shared_wallet_entries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_entries.wallet_id
        AND (
          w.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.shared_wallet_members m
            WHERE m.wallet_id = w.id
              AND (m.user_id = auth.uid() OR lower(m.member_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
          )
        )
    )
  );

DROP POLICY IF EXISTS "shared_wallet_entries_write" ON public.shared_wallet_entries;
CREATE POLICY "shared_wallet_entries_write" ON public.shared_wallet_entries
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_entries.wallet_id
        AND (
          w.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.shared_wallet_members m
            WHERE m.wallet_id = w.id
              AND m.role IN ('owner', 'editor')
              AND (m.user_id = auth.uid() OR lower(m.member_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
          )
        )
    )
  );

DROP POLICY IF EXISTS "shared_wallet_entries_delete" ON public.shared_wallet_entries;
CREATE POLICY "shared_wallet_entries_delete" ON public.shared_wallet_entries
  FOR DELETE USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.shared_wallets w
      WHERE w.id = shared_wallet_entries.wallet_id AND w.owner_id = auth.uid()
    )
  );
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000004_business_umkm_shared_wallets.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000005_global_locale_currency.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Worldwide Multi-Currency, Country & Multi-Language Support
-- Allows all ISO-4217 3-letter currencies, ISO-3166-1 countries, and ISO-639-1 languages.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'ID',
  ADD COLUMN IF NOT EXISTS language_code TEXT NOT NULL DEFAULT 'id';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_country_code_iso2_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_country_code_iso2_chk
      CHECK (country_code ~ '^[A-Z]{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_language_code_iso_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_language_code_iso_chk
      CHECK (language_code ~ '^[a-z]{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_currency_code_iso3_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_currency_code_iso3_chk
      CHECK (currency_code ~ '^[A-Z]{3}$');
  END IF;
END $$;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000005_global_locale_currency.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261219000006_pro_features_suite.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- NUSARTA Pro Features Suite Migration
-- 1. Saving Pockets / Envelopes (Kantong Tabungan)
-- 2. Split Bill Records

CREATE TABLE IF NOT EXISTS public.user_pockets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NULL REFERENCES public.accounts(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  balance numeric(18, 2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  target_amount numeric(18, 2) NOT NULL DEFAULT 0 CHECK (target_amount >= 0),
  color text NOT NULL DEFAULT '#0B6E4F',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_pockets_user_id ON public.user_pockets (user_id, created_at DESC);

ALTER TABLE public.user_pockets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_pockets_owner_all" ON public.user_pockets;
CREATE POLICY "user_pockets_owner_all"
  ON public.user_pockets
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.split_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  grand_total numeric(18, 2) NOT NULL CHECK (grand_total >= 0),
  currency_code text NOT NULL DEFAULT 'IDR' CHECK (currency_code ~ '^[A-Z]{3}$'),
  participants jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_split_bills_user_id ON public.split_bills (user_id, created_at DESC);

ALTER TABLE public.split_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "split_bills_owner_all" ON public.split_bills;
CREATE POLICY "split_bills_owner_all"
  ON public.split_bills
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261219000006_pro_features_suite.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261220000001_profile_avatar_username.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA — Profile Photo (Avatar), Username & Account Hub Schema
--
-- Adds `avatar_url`, `username`, `phone`, and `bio` columns to
-- `public.profiles` and guarantees the `avatars` Storage bucket
-- with strict caller-owned folder (`<uid>/`) RLS policies.
-- Safe and idempotent to run multiple times in Supabase SQL Editor.
-- ============================================================

alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists avatar_url text,
  add column if not exists username text,
  add column if not exists phone text,
  add column if not exists bio text;

-- Enforce clean lowercase unique usernames when provided
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null and length(trim(username)) > 0;

-- Ensure public-read, caller-owned-write avatars bucket exists
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261220000001_profile_avatar_username.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261226000001_enterprise_workspaces_rbac.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA ENTERPRISE — PHASE 2: MULTI-WORKSPACE, RBAC, BRANCHES & IDEMPOTENCY
-- Migration: 20261226000001_enterprise_workspaces_rbac.sql
--
-- GUARANTEES:
--   1. 100% ADDITIVE & NON-DESTRUCTIVE (zero DROP TABLE / DROP COLUMN).
--   2. Preserves all existing user profiles, accounts, transactions,
--      budgets, goals, debts, recurring schedules, investments,
--      business_entries, and shared_wallets.
--   3. Automatic idempotent backfill of Personal / Business / Family
--      workspaces for all existing users.
--   4. Backward-compatible BEFORE INSERT trigger so legacy clients
--      (e.g. Flutter v2.5.0) omitting workspace_id continue working seamlessly.
--   5. Strict multi-tenant Row Level Security (zero cross-workspace leaks).
-- ============================================================

-- ============================================================
-- 1. ENUMS (Idempotent)
-- ============================================================
do $$ begin
  create type public.workspace_type as enum ('personal', 'family', 'business');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.workspace_role as enum (
    'owner',
    'admin',
    'accountant',
    'finance_staff',
    'family_member',
    'viewer'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.workspace_member_status as enum ('active', 'invited', 'revoked');
exception when duplicate_object then null; end $$;

-- ============================================================
-- 2. CORE ENTERPRISE TENANCY TABLES
-- ============================================================
create table if not exists public.workspaces (
  id                       uuid primary key default gen_random_uuid(),
  owner_id                 uuid not null references public.profiles(id) on delete cascade,
  name                     text not null check (char_length(trim(name)) between 1 and 120),
  slug                     text not null check (char_length(trim(slug)) between 2 and 80),
  workspace_type           public.workspace_type not null default 'personal',
  legal_name               text,
  tax_id                   text,
  base_currency            text not null default 'IDR' check (base_currency ~ '^[A-Z]{3}$'),
  fiscal_year_start_month  smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  is_default               boolean not null default false,
  is_archived              boolean not null default false,
  metadata                 jsonb not null default '{}'::jsonb,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (owner_id, slug)
);

create index if not exists idx_workspaces_owner_type
  on public.workspaces (owner_id, workspace_type)
  where not is_archived;

-- Enforce at most one default personal workspace per owner
create unique index if not exists idx_workspaces_one_default_personal
  on public.workspaces (owner_id)
  where workspace_type = 'personal' and is_default = true and not is_archived;

create table if not exists public.workspace_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  user_id       uuid references public.profiles(id) on delete cascade,
  member_email  text not null check (char_length(trim(member_email)) between 3 and 160),
  role          public.workspace_role not null default 'viewer',
  status        public.workspace_member_status not null default 'active',
  invited_by    uuid references public.profiles(id) on delete set null,
  joined_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, member_email)
);

create index if not exists idx_workspace_members_user_active
  on public.workspace_members (user_id, workspace_id, role)
  where status = 'active';

create index if not exists idx_workspace_members_email_lower
  on public.workspace_members (lower(member_email), workspace_id);

create table if not exists public.branches (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  code            text not null check (char_length(trim(code)) between 1 and 24),
  name            text not null check (char_length(trim(name)) between 1 and 120),
  city            text,
  address         text,
  is_headquarters boolean not null default false,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (workspace_id, code)
);

create index if not exists idx_branches_workspace_active
  on public.branches (workspace_id)
  where is_active = true;

-- API v1 Idempotency Store (prevents double-execution on network retries)
create table if not exists public.api_idempotency_keys (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  workspace_id         uuid references public.workspaces(id) on delete cascade,
  idempotency_key      text not null check (char_length(idempotency_key) between 16 and 128),
  endpoint             text not null,
  request_fingerprint  text not null,
  response_status      integer not null,
  response_body        jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  expires_at           timestamptz not null default (now() + interval '48 hours'),
  unique (user_id, endpoint, idempotency_key)
);

create index if not exists idx_api_idempotency_expires
  on public.api_idempotency_keys (expires_at);

-- Updated_at triggers on new tables
drop trigger if exists set_updated_at_workspaces on public.workspaces;
create trigger set_updated_at_workspaces before update on public.workspaces
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_workspace_members on public.workspace_members;
create trigger set_updated_at_workspace_members before update on public.workspace_members
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_branches on public.branches;
create trigger set_updated_at_branches before update on public.branches
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. RBAC & WORKSPACE HELPER FUNCTIONS (SECURITY DEFINER)
-- ============================================================
create or replace function public.has_workspace_role(
  p_workspace_id uuid,
  p_roles text[] default array['owner','admin','accountant','finance_staff','family_member','viewer']
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_workspace_id is not null
    and auth.uid() is not null
    and (
      exists (
        select 1
        from public.workspaces w
        where w.id = p_workspace_id
          and w.owner_id = auth.uid()
          and not w.is_archived
      )
      or exists (
        select 1
        from public.workspace_members m
        where m.workspace_id = p_workspace_id
          and m.status = 'active'
          and m.role::text = any(p_roles)
          and (
            m.user_id = auth.uid()
            or lower(m.member_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
          )
      )
    );
$$;

revoke all on function public.has_workspace_role(uuid, text[]) from public;
grant execute on function public.has_workspace_role(uuid, text[]) to authenticated;

create or replace function public.ensure_personal_workspace(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ws_id uuid;
  v_email text;
  v_currency text;
begin
  if p_user_id is null then
    return null;
  end if;

  select id into v_ws_id
  from public.workspaces
  where owner_id = p_user_id
    and workspace_type = 'personal'
    and is_default = true
    and not is_archived
  limit 1;

  if v_ws_id is not null then
    return v_ws_id;
  end if;

  select coalesce(email, p_user_id::text || '@local.nusarta'),
         coalesce(nullif(upper(currency_code), ''), 'IDR')
    into v_email, v_currency
  from public.profiles
  where id = p_user_id;

  if v_email is null then
    return null;
  end if;

  insert into public.workspaces (
    owner_id, name, slug, workspace_type, base_currency, is_default
  )
  values (
    p_user_id,
    'Keuangan Pribadi',
    'personal-default',
    'personal',
    case when v_currency ~ '^[A-Z]{3}$' then v_currency else 'IDR' end,
    true
  )
  on conflict (owner_id, slug) do update set is_default = true
  returning id into v_ws_id;

  insert into public.workspace_members (
    workspace_id, user_id, member_email, role, status, invited_by, joined_at
  )
  values (
    v_ws_id, p_user_id, lower(v_email), 'owner', 'active', p_user_id, now()
  )
  on conflict (workspace_id, member_email) do update
    set user_id = excluded.user_id,
        role = 'owner',
        status = 'active';

  return v_ws_id;
end;
$$;

revoke all on function public.ensure_personal_workspace(uuid) from public;
grant execute on function public.ensure_personal_workspace(uuid) to authenticated, service_role;

-- ============================================================
-- 4. ADDITIVE EXTENSION OF EXISTING TABLES (ZERO DATA LOSS)
-- ============================================================
alter table public.accounts
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null,
  add column if not exists branch_id uuid references public.branches(id) on delete set null;

alter table public.categories
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.transactions
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null,
  add column if not exists branch_id uuid references public.branches(id) on delete set null,
  add column if not exists client_idempotency_key text;

alter table public.budgets
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.financial_goals
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.debts_receivables
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.recurring_schedules
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.investments_assets
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

alter table public.business_entries
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null,
  add column if not exists branch_id uuid references public.branches(id) on delete set null;

alter table public.shared_wallets
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null;

-- Duplicate prevention index for offline & API v1 retries
create unique index if not exists idx_transactions_user_idempotency
  on public.transactions (user_id, client_idempotency_key)
  where client_idempotency_key is not null;

create index if not exists idx_accounts_workspace on public.accounts (workspace_id) where not is_archived;
create index if not exists idx_transactions_workspace_date on public.transactions (workspace_id, occurred_at desc);
create index if not exists idx_budgets_workspace on public.budgets (workspace_id);
create index if not exists idx_categories_workspace on public.categories (workspace_id);
create index if not exists idx_business_entries_workspace on public.business_entries (workspace_id, occurred_on desc);

-- ============================================================
-- 5. IDEMPOTENT BACKFILL OF EXISTING PRODUCTION DATA
-- ============================================================
do $$
declare
  r record;
  v_personal_ws uuid;
  v_biz_ws uuid;
  v_fam_ws uuid;
begin
  -- 5a. Ensure every existing user has a Personal Workspace and link existing personal records
  for r in select id, email, currency_code from public.profiles loop
    v_personal_ws := public.ensure_personal_workspace(r.id);

    update public.accounts set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.categories set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.transactions set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.budgets set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.financial_goals set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.debts_receivables set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.recurring_schedules set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;
    update public.investments_assets set workspace_id = v_personal_ws
      where user_id = r.id and workspace_id is null;

    -- 5b. If user already recorded UMKM business entries, create a Business Workspace and attach them
    if exists (select 1 from public.business_entries where user_id = r.id and workspace_id is null) then
      insert into public.workspaces (owner_id, name, slug, workspace_type, base_currency, is_default)
      values (
        r.id,
        'Bisnis Utama',
        'business-primary',
        'business',
        case when upper(coalesce(r.currency_code, 'IDR')) ~ '^[A-Z]{3}$' then upper(r.currency_code) else 'IDR' end,
        false
      )
      on conflict (owner_id, slug) do update set updated_at = now()
      returning id into v_biz_ws;

      insert into public.workspace_members (workspace_id, user_id, member_email, role, status, invited_by, joined_at)
      values (v_biz_ws, r.id, lower(coalesce(r.email, r.id::text || '@local.nusarta')), 'owner', 'active', r.id, now())
      on conflict (workspace_id, member_email) do nothing;

      insert into public.branches (workspace_id, code, name, is_headquarters)
      values (v_biz_ws, 'HQ', 'Kantor Pusat', true)
      on conflict (workspace_id, code) do nothing;

      update public.business_entries set workspace_id = v_biz_ws
        where user_id = r.id and workspace_id is null;
    end if;

    -- 5c. If user owns shared wallets, create a Family Workspace and attach them
    if exists (select 1 from public.shared_wallets where owner_id = r.id and workspace_id is null) then
      insert into public.workspaces (owner_id, name, slug, workspace_type, base_currency, is_default)
      values (
        r.id,
        'Keuangan Keluarga',
        'family-primary',
        'family',
        case when upper(coalesce(r.currency_code, 'IDR')) ~ '^[A-Z]{3}$' then upper(r.currency_code) else 'IDR' end,
        false
      )
      on conflict (owner_id, slug) do update set updated_at = now()
      returning id into v_fam_ws;

      insert into public.workspace_members (workspace_id, user_id, member_email, role, status, invited_by, joined_at)
      values (v_fam_ws, r.id, lower(coalesce(r.email, r.id::text || '@local.nusarta')), 'owner', 'active', r.id, now())
      on conflict (workspace_id, member_email) do nothing;

      update public.shared_wallets set workspace_id = v_fam_ws
        where owner_id = r.id and workspace_id is null;
    end if;
  end loop;
end $$;

-- ============================================================
-- 6. BACKWARD-COMPATIBLE DEFAULT WORKSPACE TRIGGER (LEGACY CLIENTS)
-- ============================================================
create or replace function public.assign_default_workspace_if_null()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account_ws uuid;
begin
  if new.workspace_id is null then
    -- For transactions, inherit account's workspace first to preserve workspace isolation
    if tg_table_name = 'transactions' and new.account_id is not null then
      select workspace_id into v_account_ws from public.accounts where id = new.account_id;
      if v_account_ws is not null then
        new.workspace_id := v_account_ws;
      end if;
    end if;

    if new.workspace_id is null and new.user_id is not null then
      new.workspace_id := public.ensure_personal_workspace(new.user_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_accounts_default_ws on public.accounts;
create trigger trg_accounts_default_ws before insert on public.accounts
  for each row execute function public.assign_default_workspace_if_null();

drop trigger if exists trg_transactions_default_ws on public.transactions;
create trigger trg_transactions_default_ws before insert on public.transactions
  for each row execute function public.assign_default_workspace_if_null();

drop trigger if exists trg_categories_default_ws on public.categories;
create trigger trg_categories_default_ws before insert on public.categories
  for each row execute function public.assign_default_workspace_if_null();

drop trigger if exists trg_budgets_default_ws on public.budgets;
create trigger trg_budgets_default_ws before insert on public.budgets
  for each row execute function public.assign_default_workspace_if_null();

drop trigger if exists trg_goals_default_ws on public.financial_goals;
create trigger trg_goals_default_ws before insert on public.financial_goals
  for each row execute function public.assign_default_workspace_if_null();

-- ============================================================
-- 7. STRICT MULTI-TENANT ROW LEVEL SECURITY (ZERO LEAKAGE)
-- ============================================================
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.branches enable row level security;
alter table public.api_idempotency_keys enable row level security;

-- Workspaces: readable by active members & owner; writable only by owner/admin
drop policy if exists "workspaces_select_member" on public.workspaces;
create policy "workspaces_select_member" on public.workspaces
  for select to authenticated
  using (owner_id = auth.uid() or public.has_workspace_role(id));

drop policy if exists "workspaces_insert_owner" on public.workspaces;
create policy "workspaces_insert_owner" on public.workspaces
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "workspaces_update_admin" on public.workspaces;
create policy "workspaces_update_admin" on public.workspaces
  for update to authenticated
  using (owner_id = auth.uid() or public.has_workspace_role(id, array['owner','admin']))
  with check (owner_id = auth.uid() or public.has_workspace_role(id, array['owner','admin']));

drop policy if exists "workspaces_delete_owner" on public.workspaces;
create policy "workspaces_delete_owner" on public.workspaces
  for delete to authenticated
  using (owner_id = auth.uid() and not is_default);

-- Workspace Members: readable by workspace members; managed by owner/admin
drop policy if exists "workspace_members_select" on public.workspace_members;
create policy "workspace_members_select" on public.workspace_members
  for select to authenticated
  using (
    user_id = auth.uid()
    or lower(member_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.has_workspace_role(workspace_id)
  );

drop policy if exists "workspace_members_manage_admin" on public.workspace_members;
create policy "workspace_members_manage_admin" on public.workspace_members
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','admin']))
  with check (public.has_workspace_role(workspace_id, array['owner','admin']));

-- Branches: readable by workspace members; managed by owner/admin
drop policy if exists "branches_select_member" on public.branches;
create policy "branches_select_member" on public.branches
  for select to authenticated
  using (public.has_workspace_role(workspace_id));

drop policy if exists "branches_manage_admin" on public.branches;
create policy "branches_manage_admin" on public.branches
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','admin']))
  with check (public.has_workspace_role(workspace_id, array['owner','admin']));

-- API Idempotency Keys: strictly caller-owned
drop policy if exists "api_idempotency_own" on public.api_idempotency_keys;
create policy "api_idempotency_own" on public.api_idempotency_keys
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ============================================================
-- 8. ENTERPRISE FEATURE FLAGS (Gradual Rollout & Instant Rollback)
-- ============================================================
insert into public.feature_flags (id, enabled, description) values
  ('enterprise_workspaces', true, 'Multi-workspace isolation (Personal, Family, Multi-Business) with RBAC'),
  ('enterprise_api_v1', true, 'Versioned REST API /api/v1/* with idempotency and strict JWT RLS'),
  ('enterprise_accounting', false, 'Phase 4 Double-Entry Accounting Engine (CoA, Journal, Ledger, Financial Statements)'),
  ('nusarta_connect_sandbox', false, 'Phase 6 NUSARTA CONNECT Official Open Banking / Sandbox Integration')
on conflict (id) do nothing;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261226000001_enterprise_workspaces_rbac.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261226000002_enterprise_accounting_engine.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA ENTERPRISE — PHASE 4: DOUBLE-ENTRY ACCOUNTING ENGINE
-- Migration: 20261226000002_enterprise_accounting_engine.sql
--
-- GUARANTEES:
--   1. 100% ADDITIVE & NON-DESTRUCTIVE.
--   2. Strict Double-Entry Accounting invariants enforced in PostgreSQL:
--      - Every posted journal entry MUST satisfy SUM(debit) = SUM(credit) > 0.
--      - Every journal line MUST be strictly one-sided (debit > 0 XOR credit > 0).
--      - Posted and reversed journals are IMMUTABLE (no UPDATE/DELETE);
--        corrections MUST go through `reverse_journal_entry()`.
--      - Closed/locked accounting periods block posting and reversals.
--   3. Strict Multi-Tenant RLS via `public.has_workspace_role()`.
--   4. Immutable audit trail logged on every post & reversal.
-- ============================================================

-- ============================================================
-- 1. ENUMS
-- ============================================================
do $$ begin
  create type public.coa_account_type as enum (
    'asset',
    'liability',
    'equity',
    'revenue',
    'cogs',
    'expense'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.normal_balance_side as enum ('debit', 'credit');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.journal_status as enum ('draft', 'posted', 'reversed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.accounting_period_status as enum ('open', 'closed', 'locked');
exception when duplicate_object then null; end $$;

-- ============================================================
-- 2. TABLES
-- ============================================================
create table if not exists public.chart_of_accounts (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  code            text not null check (char_length(trim(code)) between 2 and 24),
  name            text not null check (char_length(trim(name)) between 2 and 120),
  account_type    public.coa_account_type not null,
  normal_balance  public.normal_balance_side not null,
  parent_id       uuid references public.chart_of_accounts(id) on delete set null,
  currency_code   text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  is_system       boolean not null default false,
  is_active       boolean not null default true,
  description     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (workspace_id, code)
);

create index if not exists idx_coa_workspace_type
  on public.chart_of_accounts (workspace_id, account_type, code);

create table if not exists public.accounting_periods (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 2 and 64),
  start_date   date not null,
  end_date     date not null,
  status       public.accounting_period_status not null default 'open',
  closed_at    timestamptz,
  closed_by    uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (start_date <= end_date),
  unique (workspace_id, start_date, end_date)
);

create index if not exists idx_accounting_periods_ws_dates
  on public.accounting_periods (workspace_id, start_date, end_date);

create table if not exists public.journal_entries (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  branch_id       uuid references public.branches(id) on delete set null,
  entry_number    text not null check (char_length(trim(entry_number)) between 3 and 48),
  entry_date      date not null,
  description     text not null check (char_length(trim(description)) between 2 and 300),
  reference       text,
  source_type     text not null default 'manual' check (
    source_type in ('manual', 'transaction', 'invoice', 'bill', 'transfer', 'depreciation', 'adjustment', 'reversal')
  ),
  source_id       uuid,
  status          public.journal_status not null default 'draft',
  currency_code   text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  total_debit     numeric(18, 4) not null default 0 check (total_debit >= 0),
  total_credit    numeric(18, 4) not null default 0 check (total_credit >= 0),
  reversal_of_id  uuid references public.journal_entries(id) on delete restrict,
  reversed_by_id  uuid references public.journal_entries(id) on delete restrict,
  posted_at       timestamptz,
  posted_by       uuid references public.profiles(id) on delete set null,
  created_by      uuid not null references public.profiles(id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (workspace_id, entry_number),
  check (status <> 'posted' or (total_debit > 0 and total_debit = total_credit))
);

create index if not exists idx_journal_entries_ws_date
  on public.journal_entries (workspace_id, entry_date desc, created_at desc);

create table if not exists public.journal_lines (
  id                uuid primary key default gen_random_uuid(),
  journal_entry_id  uuid not null references public.journal_entries(id) on delete cascade,
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  account_id        uuid not null references public.chart_of_accounts(id) on delete restrict,
  line_number       smallint not null check (line_number > 0),
  description       text,
  debit             numeric(18, 4) not null default 0 check (debit >= 0),
  credit            numeric(18, 4) not null default 0 check (credit >= 0),
  currency_code     text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  fx_rate           numeric(18, 8) not null default 1 check (fx_rate > 0),
  base_debit        numeric(18, 4) not null default 0 check (base_debit >= 0),
  base_credit       numeric(18, 4) not null default 0 check (base_credit >= 0),
  created_at        timestamptz not null default now(),
  -- Strictly one-sided double-entry line invariant
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);

create index if not exists idx_journal_lines_entry
  on public.journal_lines (journal_entry_id, line_number);

create index if not exists idx_journal_lines_ws_account
  on public.journal_lines (workspace_id, account_id);

-- Updated_at triggers
drop trigger if exists set_updated_at_coa on public.chart_of_accounts;
create trigger set_updated_at_coa before update on public.chart_of_accounts
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_accounting_periods on public.accounting_periods;
create trigger set_updated_at_accounting_periods before update on public.accounting_periods
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_journal_entries on public.journal_entries;
create trigger set_updated_at_journal_entries before update on public.journal_entries
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. IMMUTABILITY & PERIOD LOCK TRIGGERS
-- ============================================================
create or replace function public.prevent_posted_journal_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if old.status in ('posted', 'reversed') then
      raise exception 'Posted or reversed journal entries cannot be deleted; use a reversal journal.'
        using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.status in ('posted', 'reversed') then
    -- Only allow transitioning posted -> reversed with reversed_by_id set
    if old.status = 'posted'
       and new.status = 'reversed'
       and new.reversed_by_id is not null
       and new.entry_date = old.entry_date
       and new.description = old.description
       and new.total_debit = old.total_debit
       and new.total_credit = old.total_credit
       and new.workspace_id = old.workspace_id then
      return new;
    end if;
    raise exception 'Posted or reversed journal entries are immutable; create a reversal journal for corrections.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_journal_entries_immutable on public.journal_entries;
create trigger trg_journal_entries_immutable
  before update or delete on public.journal_entries
  for each row execute function public.prevent_posted_journal_mutation();

create or replace function public.prevent_posted_journal_line_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry_id uuid;
  v_status public.journal_status;
begin
  v_entry_id := case when tg_op = 'DELETE' then old.journal_entry_id else new.journal_entry_id end;
  select status into v_status from public.journal_entries where id = v_entry_id;
  if v_status in ('posted', 'reversed') then
    raise exception 'Lines of a posted or reversed journal entry cannot be modified.'
      using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists trg_journal_lines_immutable on public.journal_lines;
create trigger trg_journal_lines_immutable
  before insert or update or delete on public.journal_lines
  for each row execute function public.prevent_posted_journal_line_mutation();

-- ============================================================
-- 4. DEFAULT PSAK/UMKM CHART OF ACCOUNTS SEEDER
-- ============================================================
create or replace function public.seed_default_chart_of_accounts(p_workspace_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_currency text;
  v_inserted integer := 0;
begin
  if auth.uid() is not null and not public.has_workspace_role(p_workspace_id, array['owner','admin','accountant']) then
    raise exception 'Insufficient workspace permission to seed Chart of Accounts.' using errcode = '42501';
  end if;

  select base_currency into v_currency from public.workspaces where id = p_workspace_id;
  if v_currency is null then
    raise exception 'Workspace not found.' using errcode = '22023';
  end if;

  with seed(code, name, account_type, normal_balance, description) as (
    values
      ('1101', 'Kas', 'asset'::public.coa_account_type, 'debit'::public.normal_balance_side, 'Kas tunai di tangan'),
      ('1102', 'Bank', 'asset', 'debit', 'Saldo rekening bank operasional'),
      ('1103', 'E-Wallet', 'asset', 'debit', 'Saldo dompet digital (DANA, GoPay, OVO, ShopeePay)'),
      ('1201', 'Piutang Usaha (AR)', 'asset', 'debit', 'Tagihan kepada pelanggan / invoice belum lunas'),
      ('1301', 'Persediaan Barang', 'asset', 'debit', 'Nilai stok barang dagang / bahan baku'),
      ('1401', 'Aset Tetap', 'asset', 'debit', 'Peralatan, kendaraan, properti, dan inventaris'),
      ('1402', 'Akumulasi Penyusutan', 'asset', 'credit', 'Kontra-aset akumulasi depresiasi aset tetap'),
      ('2101', 'Hutang Usaha (AP)', 'liability', 'credit', 'Kewajiban kepada pemasok / tagihan belum dibayar'),
      ('2201', 'Hutang PPN Keluaran', 'liability', 'credit', 'Pajak Pertambahan Nilai yang harus disetor'),
      ('2202', 'Hutang PPh', 'liability', 'credit', 'Kewajiban PPh Final / PPh 21 / PPh 23'),
      ('2301', 'Hutang Bank & Pinjaman', 'liability', 'credit', 'Pinjaman jangka pendek maupun panjang'),
      ('3101', 'Modal Pemilik', 'equity', 'credit', 'Setoran modal awal & tambahan pemilik'),
      ('3201', 'Laba Ditahan', 'equity', 'credit', 'Akumulasi laba bersih periode sebelumnya'),
      ('4101', 'Pendapatan Usaha', 'revenue', 'credit', 'Penjualan produk, jasa, dan pendapatan utama'),
      ('4201', 'Pendapatan Lain-lain', 'revenue', 'credit', 'Bunga, cashback, dan selisih kurs menguntungkan'),
      ('5101', 'Harga Pokok Penjualan (HPP)', 'cogs', 'debit', 'Biaya langsung pembelian/produksi barang terjual'),
      ('6101', 'Beban Operasional', 'expense', 'debit', 'Biaya operasional rutin harian'),
      ('6102', 'Beban Gaji & Upah', 'expense', 'debit', 'Gaji karyawan, tunjangan, dan honorarium'),
      ('6103', 'Beban Sewa & Utilitas', 'expense', 'debit', 'Sewa kantor/toko, listrik, air, internet'),
      ('6104', 'Beban Biaya Admin Bank', 'expense', 'debit', 'Biaya transfer, admin bank & payment gateway'),
      ('6105', 'Beban Penyusutan', 'expense', 'debit', 'Penyusutan periodik aset tetap'),
      ('6106', 'Beban Pajak', 'expense', 'debit', 'Beban pajak penghasilan dan retribusi')
  )
  insert into public.chart_of_accounts (
    workspace_id, code, name, account_type, normal_balance, currency_code, is_system, is_active, description
  )
  select p_workspace_id, s.code, s.name, s.account_type, s.normal_balance, v_currency, true, true, s.description
  from seed s
  on conflict (workspace_id, code) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

revoke all on function public.seed_default_chart_of_accounts(uuid) from public;
grant execute on function public.seed_default_chart_of_accounts(uuid) to authenticated, service_role;

-- ============================================================
-- 5. ATOMIC DOUBLE-ENTRY POSTING & REVERSAL RPCs
-- ============================================================
create or replace function public.post_journal_entry(
  p_workspace_id uuid,
  p_entry_date   date,
  p_description  text,
  p_lines        jsonb,
  p_reference    text default null,
  p_source_type  text default 'manual',
  p_source_id    uuid default null,
  p_branch_id    uuid default null
)
returns public.journal_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_currency text;
  v_entry public.journal_entries;
  v_total_debit numeric(18, 4) := 0;
  v_total_credit numeric(18, 4) := 0;
  v_line_count integer := 0;
  v_line jsonb;
  v_acc_id uuid;
  v_debit numeric(18, 4);
  v_credit numeric(18, 4);
  v_entry_no text;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not public.has_workspace_role(p_workspace_id, array['owner','admin','accountant','finance_staff']) then
    raise exception 'Insufficient workspace permission to post journal entries.' using errcode = '42501';
  end if;

  -- Check accounting period lock
  if exists (
    select 1 from public.accounting_periods
    where workspace_id = p_workspace_id
      and p_entry_date between start_date and end_date
      and status in ('closed', 'locked')
  ) then
    raise exception 'Accounting period for % is closed or locked.', p_entry_date using errcode = '42501';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 2 then
    raise exception 'A double-entry journal requires at least 2 lines.' using errcode = '22023';
  end if;

  select base_currency into v_currency from public.workspaces where id = p_workspace_id;
  if v_currency is null then
    raise exception 'Workspace not found.' using errcode = '22023';
  end if;

  -- Pre-validate all lines and verify SUM(debit) == SUM(credit)
  for v_line in select * from jsonb_array_elements(p_lines) loop
    v_line_count := v_line_count + 1;
    v_acc_id := (v_line ->> 'account_id')::uuid;
    v_debit := coalesce((v_line ->> 'debit')::numeric(18, 4), 0);
    v_credit := coalesce((v_line ->> 'credit')::numeric(18, 4), 0);

    if not exists (
      select 1 from public.chart_of_accounts
      where id = v_acc_id and workspace_id = p_workspace_id and is_active = true
    ) then
      raise exception 'Account % is invalid or inactive in this workspace.', v_acc_id using errcode = '22023';
    end if;

    if not ((v_debit > 0 and v_credit = 0) or (v_credit > 0 and v_debit = 0)) then
      raise exception 'Journal line % must have strictly positive debit OR credit (not both or zero).', v_line_count using errcode = '22023';
    end if;

    v_total_debit := v_total_debit + v_debit;
    v_total_credit := v_total_credit + v_credit;
  end loop;

  if v_total_debit <= 0 or v_total_debit <> v_total_credit then
    raise exception 'Unbalanced journal entry: debit (%) != credit (%).', v_total_debit, v_total_credit using errcode = '22023';
  end if;

  v_entry_no := 'JE-' || to_char(p_entry_date, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  -- Insert as draft first, insert lines, then atomically post so line immutability trigger allows initial line insert
  insert into public.journal_entries (
    workspace_id, branch_id, entry_number, entry_date, description, reference,
    source_type, source_id, status, currency_code, total_debit, total_credit, created_by
  )
  values (
    p_workspace_id, p_branch_id, v_entry_no, p_entry_date, trim(p_description), nullif(trim(coalesce(p_reference, '')), ''),
    p_source_type, p_source_id, 'draft', v_currency, v_total_debit, v_total_credit, v_uid
  )
  returning * into v_entry;

  v_line_count := 0;
  for v_line in select * from jsonb_array_elements(p_lines) loop
    v_line_count := v_line_count + 1;
    v_debit := coalesce((v_line ->> 'debit')::numeric(18, 4), 0);
    v_credit := coalesce((v_line ->> 'credit')::numeric(18, 4), 0);
    insert into public.journal_lines (
      journal_entry_id, workspace_id, account_id, line_number, description,
      debit, credit, currency_code, fx_rate, base_debit, base_credit
    )
    values (
      v_entry.id, p_workspace_id, (v_line ->> 'account_id')::uuid, v_line_count,
      nullif(trim(coalesce(v_line ->> 'description', '')), ''),
      v_debit, v_credit, v_currency, 1, v_debit, v_credit
    );
  end loop;

  update public.journal_entries
     set status = 'posted',
         posted_at = now(),
         posted_by = v_uid
   where id = v_entry.id
   returning * into v_entry;

  insert into public.audit_events (user_id, event_type, metadata)
  values (
    v_uid,
    'journal_posted',
    jsonb_build_object(
      'workspace_id', p_workspace_id,
      'journal_id', v_entry.id,
      'entry_number', v_entry.entry_number,
      'total_debit', v_total_debit
    )
  );

  return v_entry;
end;
$$;

revoke all on function public.post_journal_entry(uuid, date, text, jsonb, text, text, uuid, uuid) from public;
grant execute on function public.post_journal_entry(uuid, date, text, jsonb, text, text, uuid, uuid) to authenticated;

create or replace function public.reverse_journal_entry(
  p_journal_id    uuid,
  p_reversal_date date default current_date,
  p_reason        text default 'Jurnal Pembalik (Koreksi)'
)
returns public.journal_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_orig public.journal_entries;
  v_rev public.journal_entries;
  v_rev_lines jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select * into v_orig from public.journal_entries where id = p_journal_id for update;
  if not found then
    raise exception 'Journal entry not found.' using errcode = '22023';
  end if;

  if not public.has_workspace_role(v_orig.workspace_id, array['owner','admin','accountant']) then
    raise exception 'Only owner, admin, or accountant can reverse a posted journal.' using errcode = '42501';
  end if;

  if v_orig.status <> 'posted' then
    raise exception 'Only posted journal entries can be reversed (current status: %).', v_orig.status using errcode = '22023';
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'account_id', account_id,
      'debit', credit,
      'credit', debit,
      'description', coalesce(description, 'Reversal ' || v_orig.entry_number)
    ) order by line_number
  )
  into v_rev_lines
  from public.journal_lines
  where journal_entry_id = v_orig.id;

  v_rev := public.post_journal_entry(
    v_orig.workspace_id,
    p_reversal_date,
    coalesce(nullif(trim(p_reason), ''), 'Reversal') || ' (' || v_orig.entry_number || ')',
    v_rev_lines,
    v_orig.entry_number,
    'reversal',
    v_orig.id,
    v_orig.branch_id
  );

  update public.journal_entries
     set status = 'reversed',
         reversed_by_id = v_rev.id
   where id = v_orig.id;

  insert into public.audit_events (user_id, event_type, metadata)
  values (
    v_uid,
    'journal_reversed',
    jsonb_build_object(
      'workspace_id', v_orig.workspace_id,
      'original_journal_id', v_orig.id,
      'reversal_journal_id', v_rev.id
    )
  );

  return v_rev;
end;
$$;

revoke all on function public.reverse_journal_entry(uuid, date, text) from public;
grant execute on function public.reverse_journal_entry(uuid, date, text) to authenticated;

-- ============================================================
-- 6. STRICT MULTI-TENANT ROW LEVEL SECURITY
-- ============================================================
alter table public.chart_of_accounts enable row level security;
alter table public.accounting_periods enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;

drop policy if exists "coa_select_member" on public.chart_of_accounts;
create policy "coa_select_member" on public.chart_of_accounts
  for select to authenticated
  using (public.has_workspace_role(workspace_id));

drop policy if exists "coa_manage_accountant" on public.chart_of_accounts;
create policy "coa_manage_accountant" on public.chart_of_accounts
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','admin','accountant']))
  with check (public.has_workspace_role(workspace_id, array['owner','admin','accountant']));

drop policy if exists "periods_select_member" on public.accounting_periods;
create policy "periods_select_member" on public.accounting_periods
  for select to authenticated
  using (public.has_workspace_role(workspace_id));

drop policy if exists "periods_manage_accountant" on public.accounting_periods;
create policy "periods_manage_accountant" on public.accounting_periods
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','admin','accountant']))
  with check (public.has_workspace_role(workspace_id, array['owner','admin','accountant']));

drop policy if exists "journals_select_member" on public.journal_entries;
create policy "journals_select_member" on public.journal_entries
  for select to authenticated
  using (public.has_workspace_role(workspace_id));

drop policy if exists "journal_lines_select_member" on public.journal_lines;
create policy "journal_lines_select_member" on public.journal_lines
  for select to authenticated
  using (public.has_workspace_role(workspace_id));

-- Direct INSERT/UPDATE/DELETE on journals is gated through `post_journal_entry` & `reverse_journal_entry` RPCs
revoke insert, update, delete on public.journal_entries from anon, authenticated;
revoke insert, update, delete on public.journal_lines from anon, authenticated;

-- Seed default PSAK CoA for all existing workspaces
do $$
declare
  w record;
begin
  for w in select id from public.workspaces where not is_archived loop
    perform public.seed_default_chart_of_accounts(w.id);
  end loop;
end $$;

-- Activate enterprise accounting feature flag
update public.feature_flags set enabled = true where id = 'enterprise_accounting';
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261226000002_enterprise_accounting_engine.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261226000003_enterprise_erp_family_tax.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================
-- NUSARTA ENTERPRISE — PHASE 5: BUSINESS ERP, INVENTORY,
-- FIXED ASSETS, FAMILY GOVERNANCE & TAX ENGINE
-- Migration: 20261226000003_enterprise_erp_family_tax.sql
--
-- GUARANTEES:
--   1. 100% ADDITIVE & NON-DESTRUCTIVE.
--   2. Strict Multi-Tenant RLS via `public.has_workspace_role()`.
--   3. Preserves all existing `business_entries` and `shared_wallets`.
-- ============================================================

-- ============================================================
-- 1. CONTACTS (CUSTOMERS & SUPPLIERS)
-- ============================================================
create table if not exists public.contacts (
  id                  uuid primary key default gen_random_uuid(),
  workspace_id        uuid not null references public.workspaces(id) on delete cascade,
  contact_type        text not null check (contact_type in ('customer', 'supplier', 'both')),
  code                text,
  name                text not null check (char_length(trim(name)) between 1 and 140),
  email               text,
  phone               text,
  tax_id              text,
  address             text,
  payment_terms_days  integer not null default 14 check (payment_terms_days between 0 and 365),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_contacts_ws_type on public.contacts (workspace_id, contact_type);

-- ============================================================
-- 2. WAREHOUSES, PRODUCTS & INVENTORY MOVEMENTS
-- ============================================================
create table if not exists public.warehouses (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  code         text not null check (char_length(trim(code)) between 1 and 24),
  name         text not null check (char_length(trim(name)) between 1 and 120),
  address      text,
  is_default   boolean not null default false,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (workspace_id, code)
);

create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  sku              text not null check (char_length(trim(sku)) between 1 and 48),
  name             text not null check (char_length(trim(name)) between 1 and 140),
  unit             text not null default 'pcs',
  cost_price       numeric(18, 2) not null default 0 check (cost_price >= 0),
  selling_price    numeric(18, 2) not null default 0 check (selling_price >= 0),
  stock_on_hand    numeric(18, 4) not null default 0,
  min_stock_alert  numeric(18, 4) not null default 5 check (min_stock_alert >= 0),
  track_inventory  boolean not null default true,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (workspace_id, sku)
);

create table if not exists public.inventory_movements (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  product_id      uuid not null references public.products(id) on delete cascade,
  warehouse_id    uuid references public.warehouses(id) on delete set null,
  movement_type   text not null check (movement_type in ('in', 'out', 'adjustment')),
  quantity        numeric(18, 4) not null check (quantity <> 0),
  unit_cost       numeric(18, 2) not null default 0 check (unit_cost >= 0),
  reference_type  text,
  reference_id    uuid,
  note            text,
  created_by      uuid references public.profiles(id) on delete set null,
  occurred_at     timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index if not exists idx_inv_movements_ws_prod
  on public.inventory_movements (workspace_id, product_id, occurred_at desc);

-- ============================================================
-- 3. COMMERCIAL DOCUMENTS (SALES INVOICES AR & PURCHASE BILLS AP)
-- ============================================================
create table if not exists public.commercial_documents (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  branch_id         uuid references public.branches(id) on delete set null,
  doc_type          text not null check (doc_type in ('invoice', 'bill')),
  doc_number        text not null check (char_length(trim(doc_number)) between 2 and 48),
  contact_id        uuid references public.contacts(id) on delete set null,
  contact_name      text not null check (char_length(trim(contact_name)) between 1 and 140),
  issue_date        date not null default current_date,
  due_date          date not null default (current_date + 14),
  currency_code     text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  subtotal          numeric(18, 2) not null default 0 check (subtotal >= 0),
  tax_amount        numeric(18, 2) not null default 0 check (tax_amount >= 0),
  total_amount      numeric(18, 2) not null default 0 check (total_amount >= 0),
  paid_amount       numeric(18, 2) not null default 0 check (paid_amount >= 0),
  status            text not null default 'issued' check (
    status in ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void')
  ),
  journal_entry_id  uuid references public.journal_entries(id) on delete set null,
  notes             text,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (workspace_id, doc_type, doc_number)
);

create index if not exists idx_commercial_docs_ws_status
  on public.commercial_documents (workspace_id, doc_type, status, due_date);

create table if not exists public.commercial_document_lines (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references public.commercial_documents(id) on delete cascade,
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  description   text not null check (char_length(trim(description)) between 1 and 200),
  quantity      numeric(18, 4) not null default 1 check (quantity > 0),
  unit_price    numeric(18, 2) not null default 0 check (unit_price >= 0),
  tax_rate_pct  numeric(6, 3) not null default 0 check (tax_rate_pct between 0 and 100),
  line_total    numeric(18, 2) not null default 0 check (line_total >= 0),
  created_at    timestamptz not null default now()
);

-- ============================================================
-- 4. FIXED ASSETS & DEPRECIATION
-- ============================================================
create table if not exists public.fixed_assets (
  id                        uuid primary key default gen_random_uuid(),
  workspace_id              uuid not null references public.workspaces(id) on delete cascade,
  branch_id                 uuid references public.branches(id) on delete set null,
  asset_code                text not null check (char_length(trim(asset_code)) between 1 and 32),
  name                      text not null check (char_length(trim(name)) between 1 and 140),
  category                  text not null default 'Peralatan',
  acquisition_date          date not null default current_date,
  acquisition_cost          numeric(18, 2) not null check (acquisition_cost > 0),
  salvage_value             numeric(18, 2) not null default 0 check (salvage_value >= 0),
  useful_life_months        integer not null default 48 check (useful_life_months between 1 and 600),
  depreciation_method       text not null default 'straight_line' check (depreciation_method in ('straight_line')),
  accumulated_depreciation  numeric(18, 2) not null default 0 check (accumulated_depreciation >= 0),
  status                    text not null default 'active' check (status in ('active', 'disposed')),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (workspace_id, asset_code)
);

-- ============================================================
-- 5. FAMILY FINANCE GOVERNANCE (ALLOWANCES & APPROVAL REQUESTS)
-- ============================================================
create table if not exists public.family_allowances (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  member_email      text not null check (char_length(trim(member_email)) between 3 and 160),
  member_name       text not null check (char_length(trim(member_name)) between 1 and 100),
  monthly_limit     numeric(18, 2) not null check (monthly_limit > 0),
  spent_this_month  numeric(18, 2) not null default 0 check (spent_this_month >= 0),
  currency_code     text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (workspace_id, member_email)
);

create table if not exists public.approval_requests (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  requested_by    uuid not null references public.profiles(id) on delete cascade,
  requester_name  text not null default 'Anggota',
  title           text not null check (char_length(trim(title)) between 2 and 160),
  category        text not null default 'Kebutuhan Rumah Tangga',
  amount          numeric(18, 2) not null check (amount > 0),
  currency_code   text not null default 'IDR' check (currency_code ~ '^[A-Z]{3}$'),
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by      uuid references public.profiles(id) on delete set null,
  decided_at      timestamptz,
  decision_note   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_approval_requests_ws_status
  on public.approval_requests (workspace_id, status, created_at desc);

-- ============================================================
-- 6. ENTERPRISE TAX ENGINE (TAX RATES, PERIODS & TRANSACTIONS)
-- ============================================================
create table if not exists public.tax_rates (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  code          text not null check (char_length(trim(code)) between 2 and 24),
  name          text not null check (char_length(trim(name)) between 2 and 120),
  tax_type      text not null check (tax_type in ('ppn', 'pph_final', 'pph_21', 'pph_23', 'other')),
  rate_pct      numeric(6, 3) not null check (rate_pct between 0 and 100),
  is_default    boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, code)
);

create table if not exists public.tax_periods (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  period_code   text not null check (char_length(trim(period_code)) between 4 and 24),
  start_date    date not null,
  end_date      date not null,
  status        text not null default 'open' check (status in ('open', 'filed', 'paid')),
  filed_at      timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (start_date <= end_date),
  unique (workspace_id, period_code)
);

create table if not exists public.tax_transactions (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  tax_rate_id       uuid references public.tax_rates(id) on delete set null,
  tax_period_id     uuid references public.tax_periods(id) on delete set null,
  tax_code          text not null default 'PPN-11',
  tax_type          text not null default 'ppn' check (tax_type in ('ppn', 'pph_final', 'pph_21', 'pph_23', 'other')),
  direction         text not null check (direction in ('output', 'input', 'withholding')),
  tax_base          numeric(18, 2) not null check (tax_base >= 0),
  tax_amount        numeric(18, 2) not null check (tax_amount >= 0),
  reference_number  text,
  transaction_date  date not null default current_date,
  notes             text,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now()
);

create index if not exists idx_tax_tx_ws_date
  on public.tax_transactions (workspace_id, transaction_date desc);

-- Updated_at triggers
drop trigger if exists set_updated_at_contacts on public.contacts;
create trigger set_updated_at_contacts before update on public.contacts for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_warehouses on public.warehouses;
create trigger set_updated_at_warehouses before update on public.warehouses for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_products on public.products;
create trigger set_updated_at_products before update on public.products for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_commercial_docs on public.commercial_documents;
create trigger set_updated_at_commercial_docs before update on public.commercial_documents for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_fixed_assets on public.fixed_assets;
create trigger set_updated_at_fixed_assets before update on public.fixed_assets for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_family_allowances on public.family_allowances;
create trigger set_updated_at_family_allowances before update on public.family_allowances for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_approval_requests on public.approval_requests;
create trigger set_updated_at_approval_requests before update on public.approval_requests for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_tax_rates on public.tax_rates;
create trigger set_updated_at_tax_rates before update on public.tax_rates for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_tax_periods on public.tax_periods;
create trigger set_updated_at_tax_periods before update on public.tax_periods for each row execute function public.set_updated_at();

-- ============================================================
-- 7. DEFAULT INDONESIAN TAX RATES SEEDER
-- ============================================================
create or replace function public.seed_default_tax_rates(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tax_rates (workspace_id, code, name, tax_type, rate_pct, is_default)
  values
    (p_workspace_id, 'PPN-11', 'PPN Umum 11%', 'ppn', 11.000, true),
    (p_workspace_id, 'PPN-12', 'PPN Barang Mewah 12%', 'ppn', 12.000, false),
    (p_workspace_id, 'PPH-UMKM', 'PPh Final UMKM 0.5% (PP 55/2022)', 'pph_final', 0.500, false),
    (p_workspace_id, 'PPH-23', 'PPh Pasal 23 Jasa 2%', 'pph_23', 2.000, false),
    (p_workspace_id, 'PPH-21', 'PPh Pasal 21 (Konfigurasi)', 'pph_21', 5.000, false)
  on conflict (workspace_id, code) do nothing;
end;
$$;

do $$
declare w record;
begin
  for w in select id from public.workspaces where not is_archived loop
    perform public.seed_default_tax_rates(w.id);
  end loop;
end $$;

-- ============================================================
-- 8. STRICT MULTI-TENANT ROW LEVEL SECURITY (ALL PHASE 5 TABLES)
-- ============================================================
alter table public.contacts enable row level security;
alter table public.warehouses enable row level security;
alter table public.products enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.commercial_documents enable row level security;
alter table public.commercial_document_lines enable row level security;
alter table public.fixed_assets enable row level security;
alter table public.family_allowances enable row level security;
alter table public.approval_requests enable row level security;
alter table public.tax_rates enable row level security;
alter table public.tax_periods enable row level security;
alter table public.tax_transactions enable row level security;

-- Read access for active workspace members, write access for authorized roles
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'contacts','warehouses','products','inventory_movements',
    'commercial_documents','commercial_document_lines','fixed_assets',
    'family_allowances','approval_requests','tax_rates','tax_periods','tax_transactions'
  ] loop
    execute format('drop policy if exists %I on public.%I', tbl || '_select_member', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.has_workspace_role(workspace_id))',
      tbl || '_select_member', tbl
    );
    execute format('drop policy if exists %I on public.%I', tbl || '_write_role', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.has_workspace_role(workspace_id, array[''owner'',''admin'',''accountant'',''finance_staff'',''family_member''])) with check (public.has_workspace_role(workspace_id, array[''owner'',''admin'',''accountant'',''finance_staff'',''family_member'']))',
      tbl || '_write_role', tbl
    );
  end loop;
end $$;
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261226000003_enterprise_erp_family_tax.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261226000004_enterprise_nusarta_connect.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================================
-- NUSARTA ENTERPRISE — PHASE 6: NUSARTA CONNECT (BANK & E-WALLET INTEGRATION)
-- Migration : 20261226000004_enterprise_nusarta_connect.sql
-- Safe Mode : 100% Additive & Idempotent (Zero Destructive Changes)
-- Security  :
--   * Strictly prohibits storing ATM PIN, mobile banking PIN, e-wallet PIN,
--     bank passwords, or OTP anywhere in NUSARTA database.
--   * Stores only opaque/encrypted OAuth/SNAP-BI token vault references.
--   * Multi-tenant isolation enforced via has_workspace_role().
--   * Idempotency keys prevent duplicate transfers and duplicate webhooks.
-- ============================================================================

-- 1. Connected Financial Accounts (7 official statuses)
CREATE TABLE IF NOT EXISTS public.connected_financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  provider_category TEXT NOT NULL CHECK (provider_category IN ('bank', 'ewallet', 'payment_gateway')),
  integration_mode TEXT NOT NULL DEFAULT 'sandbox'
    CHECK (integration_mode IN ('sandbox', 'official_open_banking', 'statement_import')),
  connection_status TEXT NOT NULL DEFAULT 'not_connected'
    CHECK (connection_status IN (
      'not_connected',
      'connecting',
      'connected',
      'expired',
      'reauthorization_required',
      'disconnected',
      'error'
    )),
  account_holder_name TEXT,
  account_number_masked TEXT NOT NULL DEFAULT '•••• 0000',
  linked_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  provider_balance NUMERIC(20, 2) NOT NULL DEFAULT 0,
  pending_reserve NUMERIC(20, 2) NOT NULL DEFAULT 0 CHECK (pending_reserve >= 0),
  granted_scopes TEXT[] NOT NULL DEFAULT ARRAY['balance.read', 'transactions.read'],
  -- Encrypted or opaque vault reference only; never plaintext bank PIN/password/OTP.
  token_vault_ref TEXT,
  consent_granted_at TIMESTAMPTZ,
  consent_expires_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_connected_fin_accounts_ws
  ON public.connected_financial_accounts(workspace_id, connection_status);
CREATE INDEX IF NOT EXISTS idx_connected_fin_accounts_provider
  ON public.connected_financial_accounts(workspace_id, provider_code);

-- 2. Transfer & Payment Orders (Idempotent, State-Machine Driven)
CREATE TABLE IF NOT EXISTS public.transfer_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  nusarta_tx_ref TEXT NOT NULL UNIQUE,
  provider_tx_id TEXT,
  provider_reference_no TEXT,
  transfer_type TEXT NOT NULL CHECK (transfer_type IN (
    'bank_transfer',
    'ewallet_transfer',
    'internal_transfer',
    'business_payment',
    'supplier_payment',
    'customer_refund'
  )),
  integration_mode TEXT NOT NULL DEFAULT 'sandbox'
    CHECK (integration_mode IN ('sandbox', 'official_open_banking', 'manual_verified')),
  source_connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  source_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  source_account_name TEXT NOT NULL,
  source_provider_code TEXT NOT NULL,
  destination_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_provider TEXT NOT NULL,
  recipient_account_masked TEXT NOT NULL,
  amount NUMERIC(20, 2) NOT NULL CHECK (amount > 0),
  admin_fee NUMERIC(20, 2) NOT NULL DEFAULT 0 CHECK (admin_fee >= 0),
  total_debit NUMERIC(20, 2) NOT NULL CHECK (total_debit >= amount),
  currency TEXT NOT NULL DEFAULT 'IDR',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN (
    'initiated',
    'awaiting_provider_auth',
    'pending',
    'succeeded',
    'failed',
    'reversed'
  )),
  provider_auth_url TEXT,
  failure_reason TEXT,
  journal_entry_id UUID,
  receipt_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  authorized_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  reversed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_transfer_orders_ws_created
  ON public.transfer_orders(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfer_orders_provider_tx
  ON public.transfer_orders(provider_tx_id) WHERE provider_tx_id IS NOT NULL;

-- 3. Signed Webhook Events (HMAC-SHA256 Verified & Deduplicated)
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_header TEXT,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'duplicate', 'rejected')),
  error_message TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_ws_created
  ON public.webhook_events(workspace_id, created_at DESC);

-- 4. Synchronization Logs
CREATE TABLE IF NOT EXISTS public.integration_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  sync_type TEXT NOT NULL CHECK (sync_type IN ('manual', 'scheduled', 'webhook', 'statement_import')),
  status TEXT NOT NULL CHECK (status IN ('started', 'succeeded', 'partial', 'failed')),
  matched_count INTEGER NOT NULL DEFAULT 0,
  unmatched_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_integration_sync_logs_ws
  ON public.integration_sync_logs(workspace_id, created_at DESC);

-- 5. Reconciliation Items (Bank Statement Import & Matching)
CREATE TABLE IF NOT EXISTS public.reconciliation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  import_batch_id TEXT NOT NULL,
  statement_date DATE NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(20, 2) NOT NULL CHECK (amount > 0),
  direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
  provider_tx_id TEXT,
  matched_transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  match_status TEXT NOT NULL DEFAULT 'unmatched'
    CHECK (match_status IN ('matched', 'unmatched', 'duplicate', 'ignored')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reconciliation_items_ws_status
  ON public.reconciliation_items(workspace_id, match_status, statement_date DESC);

-- Updated_at Triggers (Idempotent)
CREATE OR REPLACE FUNCTION public.set_nusarta_connect_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connected_fin_accounts_updated_at ON public.connected_financial_accounts;
CREATE TRIGGER trg_connected_fin_accounts_updated_at
  BEFORE UPDATE ON public.connected_financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

DROP TRIGGER IF EXISTS trg_transfer_orders_updated_at ON public.transfer_orders;
CREATE TRIGGER trg_transfer_orders_updated_at
  BEFORE UPDATE ON public.transfer_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

DROP TRIGGER IF EXISTS trg_reconciliation_items_updated_at ON public.reconciliation_items;
CREATE TRIGGER trg_reconciliation_items_updated_at
  BEFORE UPDATE ON public.reconciliation_items
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

-- Strict Multi-Tenant Row Level Security
ALTER TABLE public.connected_financial_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_items ENABLE ROW LEVEL SECURITY;

-- Policies for connected_financial_accounts
DROP POLICY IF EXISTS "connected_fin_accounts_select" ON public.connected_financial_accounts;
CREATE POLICY "connected_fin_accounts_select" ON public.connected_financial_accounts
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "connected_fin_accounts_write" ON public.connected_financial_accounts;
CREATE POLICY "connected_fin_accounts_write" ON public.connected_financial_accounts
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']));

-- Policies for transfer_orders
DROP POLICY IF EXISTS "transfer_orders_select" ON public.transfer_orders;
CREATE POLICY "transfer_orders_select" ON public.transfer_orders
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "transfer_orders_write" ON public.transfer_orders;
CREATE POLICY "transfer_orders_write" ON public.transfer_orders
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']));

-- Policies for webhook_events
DROP POLICY IF EXISTS "webhook_events_select" ON public.webhook_events;
CREATE POLICY "webhook_events_select" ON public.webhook_events
  FOR SELECT USING (
    workspace_id IS NOT NULL
    AND public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance'])
  );

DROP POLICY IF EXISTS "webhook_events_insert" ON public.webhook_events;
CREATE POLICY "webhook_events_insert" ON public.webhook_events
  FOR INSERT WITH CHECK (
    workspace_id IS NOT NULL
    AND public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance'])
  );

-- Policies for integration_sync_logs
DROP POLICY IF EXISTS "integration_sync_logs_select" ON public.integration_sync_logs;
CREATE POLICY "integration_sync_logs_select" ON public.integration_sync_logs
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "integration_sync_logs_write" ON public.integration_sync_logs;
CREATE POLICY "integration_sync_logs_write" ON public.integration_sync_logs
  FOR INSERT WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));

-- Policies for reconciliation_items
DROP POLICY IF EXISTS "reconciliation_items_select" ON public.reconciliation_items;
CREATE POLICY "reconciliation_items_select" ON public.reconciliation_items
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "reconciliation_items_write" ON public.reconciliation_items;
CREATE POLICY "reconciliation_items_write" ON public.reconciliation_items
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261226000004_enterprise_nusarta_connect.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- BEGIN MIGRATION: 20261227000001_google_sheets_sync.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- ============================================================================
-- NUSARTA ENTERPRISE — OPTIONAL GOOGLE SHEETS SYNC INTEGRATION
-- Migration : 20261227000001_google_sheets_sync.sql
-- Safe Mode : 100% Additive & Idempotent (Zero Destructive Changes)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_sheets_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sheet_name TEXT NOT NULL DEFAULT 'NUSARTA Keuangan',
  sheet_url TEXT,
  webhook_url TEXT NOT NULL,
  auto_sync BOOLEAN NOT NULL DEFAULT FALSE,
  sync_scope TEXT[] NOT NULL DEFAULT ARRAY['summary', 'accounts', 'transactions'],
  last_synced_at TIMESTAMPTZ,
  last_row_count INTEGER NOT NULL DEFAULT 0,
  last_status TEXT NOT NULL DEFAULT 'connected'
    CHECK (last_status IN ('connected', 'syncing', 'synced', 'error', 'disconnected')),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_google_sheets_conn_ws
  ON public.google_sheets_connections(workspace_id, user_id);

DROP TRIGGER IF EXISTS trg_google_sheets_conn_updated_at ON public.google_sheets_connections;
CREATE TRIGGER trg_google_sheets_conn_updated_at
  BEFORE UPDATE ON public.google_sheets_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

ALTER TABLE public.google_sheets_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "google_sheets_conn_select" ON public.google_sheets_connections;
CREATE POLICY "google_sheets_conn_select" ON public.google_sheets_connections
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "google_sheets_conn_write" ON public.google_sheets_connections;
CREATE POLICY "google_sheets_conn_write" ON public.google_sheets_connections
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- END MIGRATION: 20261227000001_google_sheets_sync.sql
-- <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- Notify PostgREST to reload schema cache immediately after migration
NOTIFY pgrst, 'reload schema';
