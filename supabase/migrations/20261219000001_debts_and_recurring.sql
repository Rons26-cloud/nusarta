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
