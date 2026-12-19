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
