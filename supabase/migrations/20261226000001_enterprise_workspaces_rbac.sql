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
