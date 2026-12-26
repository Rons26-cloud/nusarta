-- ============================================================================
-- NUSARTA ENTERPRISE — PHASE 6: NUSARTA CONNECT (BANK & E-WALLET INTEGRATION)
-- Migration : 20261226000004_enterprise_nusarta_connect.sql
-- Safe Mode : 100% Additive & Idempotent (Zero Destructive Changes)
-- Security  :
--   * Strictly prohibits storing ATM PIN, mobile banking PIN, e-wallet PIN,
--     bank passwords, or OTP anywhere in NUSARTA database.
--   * Stores only opaque/encrypted OAuth/SNAP-BI token vault references.
--   * Multi-tenant isolation enforced via has_workspace_role().
--   * Idempotency keys prevent duplicate transfers and duplicate webhooks.
-- ============================================================================

-- 1. Connected Financial Accounts (7 official statuses)
CREATE TABLE IF NOT EXISTS public.connected_financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  provider_category TEXT NOT NULL CHECK (provider_category IN ('bank', 'ewallet', 'payment_gateway')),
  integration_mode TEXT NOT NULL DEFAULT 'sandbox'
    CHECK (integration_mode IN ('sandbox', 'official_open_banking', 'statement_import')),
  connection_status TEXT NOT NULL DEFAULT 'not_connected'
    CHECK (connection_status IN (
      'not_connected',
      'connecting',
      'connected',
      'expired',
      'reauthorization_required',
      'disconnected',
      'error'
    )),
  account_holder_name TEXT,
  account_number_masked TEXT NOT NULL DEFAULT '•••• 0000',
  linked_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  provider_balance NUMERIC(20, 2) NOT NULL DEFAULT 0,
  pending_reserve NUMERIC(20, 2) NOT NULL DEFAULT 0 CHECK (pending_reserve >= 0),
  granted_scopes TEXT[] NOT NULL DEFAULT ARRAY['balance.read', 'transactions.read'],
  -- Encrypted or opaque vault reference only; never plaintext bank PIN/password/OTP.
  token_vault_ref TEXT,
  consent_granted_at TIMESTAMPTZ,
  consent_expires_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_connected_fin_accounts_ws
  ON public.connected_financial_accounts(workspace_id, connection_status);
CREATE INDEX IF NOT EXISTS idx_connected_fin_accounts_provider
  ON public.connected_financial_accounts(workspace_id, provider_code);

-- 2. Transfer & Payment Orders (Idempotent, State-Machine Driven)
CREATE TABLE IF NOT EXISTS public.transfer_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  nusarta_tx_ref TEXT NOT NULL UNIQUE,
  provider_tx_id TEXT,
  provider_reference_no TEXT,
  transfer_type TEXT NOT NULL CHECK (transfer_type IN (
    'bank_transfer',
    'ewallet_transfer',
    'internal_transfer',
    'business_payment',
    'supplier_payment',
    'customer_refund'
  )),
  integration_mode TEXT NOT NULL DEFAULT 'sandbox'
    CHECK (integration_mode IN ('sandbox', 'official_open_banking', 'manual_verified')),
  source_connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  source_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  source_account_name TEXT NOT NULL,
  source_provider_code TEXT NOT NULL,
  destination_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_provider TEXT NOT NULL,
  recipient_account_masked TEXT NOT NULL,
  amount NUMERIC(20, 2) NOT NULL CHECK (amount > 0),
  admin_fee NUMERIC(20, 2) NOT NULL DEFAULT 0 CHECK (admin_fee >= 0),
  total_debit NUMERIC(20, 2) NOT NULL CHECK (total_debit >= amount),
  currency TEXT NOT NULL DEFAULT 'IDR',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN (
    'initiated',
    'awaiting_provider_auth',
    'pending',
    'succeeded',
    'failed',
    'reversed'
  )),
  provider_auth_url TEXT,
  failure_reason TEXT,
  journal_entry_id UUID,
  receipt_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  authorized_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  reversed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_transfer_orders_ws_created
  ON public.transfer_orders(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfer_orders_provider_tx
  ON public.transfer_orders(provider_tx_id) WHERE provider_tx_id IS NOT NULL;

-- 3. Signed Webhook Events (HMAC-SHA256 Verified & Deduplicated)
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_header TEXT,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'duplicate', 'rejected')),
  error_message TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_ws_created
  ON public.webhook_events(workspace_id, created_at DESC);

-- 4. Synchronization Logs
CREATE TABLE IF NOT EXISTS public.integration_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  sync_type TEXT NOT NULL CHECK (sync_type IN ('manual', 'scheduled', 'webhook', 'statement_import')),
  status TEXT NOT NULL CHECK (status IN ('started', 'succeeded', 'partial', 'failed')),
  matched_count INTEGER NOT NULL DEFAULT 0,
  unmatched_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_integration_sync_logs_ws
  ON public.integration_sync_logs(workspace_id, created_at DESC);

-- 5. Reconciliation Items (Bank Statement Import & Matching)
CREATE TABLE IF NOT EXISTS public.reconciliation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.connected_financial_accounts(id) ON DELETE SET NULL,
  import_batch_id TEXT NOT NULL,
  statement_date DATE NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(20, 2) NOT NULL CHECK (amount > 0),
  direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
  provider_tx_id TEXT,
  matched_transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  match_status TEXT NOT NULL DEFAULT 'unmatched'
    CHECK (match_status IN ('matched', 'unmatched', 'duplicate', 'ignored')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reconciliation_items_ws_status
  ON public.reconciliation_items(workspace_id, match_status, statement_date DESC);

-- Updated_at Triggers (Idempotent)
CREATE OR REPLACE FUNCTION public.set_nusarta_connect_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connected_fin_accounts_updated_at ON public.connected_financial_accounts;
CREATE TRIGGER trg_connected_fin_accounts_updated_at
  BEFORE UPDATE ON public.connected_financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

DROP TRIGGER IF EXISTS trg_transfer_orders_updated_at ON public.transfer_orders;
CREATE TRIGGER trg_transfer_orders_updated_at
  BEFORE UPDATE ON public.transfer_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

DROP TRIGGER IF EXISTS trg_reconciliation_items_updated_at ON public.reconciliation_items;
CREATE TRIGGER trg_reconciliation_items_updated_at
  BEFORE UPDATE ON public.reconciliation_items
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

-- Strict Multi-Tenant Row Level Security
ALTER TABLE public.connected_financial_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_items ENABLE ROW LEVEL SECURITY;

-- Policies for connected_financial_accounts
DROP POLICY IF EXISTS "connected_fin_accounts_select" ON public.connected_financial_accounts;
CREATE POLICY "connected_fin_accounts_select" ON public.connected_financial_accounts
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "connected_fin_accounts_write" ON public.connected_financial_accounts;
CREATE POLICY "connected_fin_accounts_write" ON public.connected_financial_accounts
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']));

-- Policies for transfer_orders
DROP POLICY IF EXISTS "transfer_orders_select" ON public.transfer_orders;
CREATE POLICY "transfer_orders_select" ON public.transfer_orders
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "transfer_orders_write" ON public.transfer_orders;
CREATE POLICY "transfer_orders_write" ON public.transfer_orders
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance']));

-- Policies for webhook_events
DROP POLICY IF EXISTS "webhook_events_select" ON public.webhook_events;
CREATE POLICY "webhook_events_select" ON public.webhook_events
  FOR SELECT USING (
    workspace_id IS NOT NULL
    AND public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance'])
  );

DROP POLICY IF EXISTS "webhook_events_insert" ON public.webhook_events;
CREATE POLICY "webhook_events_insert" ON public.webhook_events
  FOR INSERT WITH CHECK (
    workspace_id IS NOT NULL
    AND public.has_workspace_role(workspace_id, ARRAY['owner','admin','finance'])
  );

-- Policies for integration_sync_logs
DROP POLICY IF EXISTS "integration_sync_logs_select" ON public.integration_sync_logs;
CREATE POLICY "integration_sync_logs_select" ON public.integration_sync_logs
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "integration_sync_logs_write" ON public.integration_sync_logs;
CREATE POLICY "integration_sync_logs_write" ON public.integration_sync_logs
  FOR INSERT WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));

-- Policies for reconciliation_items
DROP POLICY IF EXISTS "reconciliation_items_select" ON public.reconciliation_items;
CREATE POLICY "reconciliation_items_select" ON public.reconciliation_items
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "reconciliation_items_write" ON public.reconciliation_items;
CREATE POLICY "reconciliation_items_write" ON public.reconciliation_items
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));
