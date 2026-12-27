-- ============================================================================
-- NUSARTA ENTERPRISE — OPTIONAL GOOGLE SHEETS SYNC INTEGRATION
-- Migration : 20261227000001_google_sheets_sync.sql
-- Safe Mode : 100% Additive & Idempotent (Zero Destructive Changes)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_sheets_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sheet_name TEXT NOT NULL DEFAULT 'NUSARTA Keuangan',
  sheet_url TEXT,
  webhook_url TEXT NOT NULL,
  auto_sync BOOLEAN NOT NULL DEFAULT FALSE,
  sync_scope TEXT[] NOT NULL DEFAULT ARRAY['summary', 'accounts', 'transactions'],
  last_synced_at TIMESTAMPTZ,
  last_row_count INTEGER NOT NULL DEFAULT 0,
  last_status TEXT NOT NULL DEFAULT 'connected'
    CHECK (last_status IN ('connected', 'syncing', 'synced', 'error', 'disconnected')),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_google_sheets_conn_ws
  ON public.google_sheets_connections(workspace_id, user_id);

DROP TRIGGER IF EXISTS trg_google_sheets_conn_updated_at ON public.google_sheets_connections;
CREATE TRIGGER trg_google_sheets_conn_updated_at
  BEFORE UPDATE ON public.google_sheets_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_nusarta_connect_updated_at();

ALTER TABLE public.google_sheets_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "google_sheets_conn_select" ON public.google_sheets_connections;
CREATE POLICY "google_sheets_conn_select" ON public.google_sheets_connections
  FOR SELECT USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance','viewer']));

DROP POLICY IF EXISTS "google_sheets_conn_write" ON public.google_sheets_connections;
CREATE POLICY "google_sheets_conn_write" ON public.google_sheets_connections
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin','accountant','finance']));
