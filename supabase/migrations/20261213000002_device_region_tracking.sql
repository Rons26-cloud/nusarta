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
