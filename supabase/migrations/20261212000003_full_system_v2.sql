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
