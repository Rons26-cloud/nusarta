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
