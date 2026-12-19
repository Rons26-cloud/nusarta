-- ============================================================================
-- NUSARTA ALL-IN-ONE SUPABASE DATABASE MIGRATION (v2.5.0)
-- Aman dijalankan berulang kali (idempotent) di Supabase -> SQL Editor.
-- Mencakup: Hutang & Tagihan, Aset & Struk, Keamanan 2FA/Audit,
-- Mode Usaha UMKM & Dompet Bersama, Negara/Bahasa Global, Kantong & Split Bill.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PART: 20261219000001_debts_and_recurring.sql
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- PART: 20261219000002_wealth_calendar_receipts_rpc.sql
-- ----------------------------------------------------------------------------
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
        WHEN v_debt.kind = 'receivable' THEN 'Pelunasan Piutang Â· ' || v_debt.person_name
        ELSE 'Pelunasan Hutang Â· ' || v_debt.person_name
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

-- ----------------------------------------------------------------------------
-- PART: 20261219000003_enterprise_security_tier1.sql
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- PART: 20261219000004_business_umkm_shared_wallets.sql
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- PART: 20261219000005_global_locale_currency.sql
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- PART: 20261219000006_pro_features_suite.sql
-- ----------------------------------------------------------------------------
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

