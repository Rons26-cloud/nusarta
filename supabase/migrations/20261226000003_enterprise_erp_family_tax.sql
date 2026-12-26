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
