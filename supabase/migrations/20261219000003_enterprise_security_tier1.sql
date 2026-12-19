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
