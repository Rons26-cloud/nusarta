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
