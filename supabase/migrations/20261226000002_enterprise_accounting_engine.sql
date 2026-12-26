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
