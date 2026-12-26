import type { NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidCurrencyCode,
  isValidUuid,
  parseJsonBody,
} from "@/lib/api-v1-server";
import {
  assertZeroCredentialHarvesting,
  CONNECT_PROVIDER_CATALOG,
  maskAccountNumber,
  type ConnectionStatus,
} from "@/lib/nusarta-connect-engine";

export const dynamic = "force-dynamic";

const VALID_STATUSES: readonly ConnectionStatus[] = [
  "not_connected",
  "connecting",
  "connected",
  "expired",
  "reauthorization_required",
  "disconnected",
  "error",
];

/**
 * GET /api/v1/integrations?workspace_id=<uuid>
 * Lists connected financial accounts & recent sync logs for the workspace.
 */
export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const workspaceId = request.nextUrl.searchParams.get("workspace_id");
  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "Parameter workspace_id tidak valid.", 400);
  }

  let connQuery = auth.ctx.client
    .from("connected_financial_accounts")
    .select("*")
    .order("updated_at", { ascending: false });
  if (workspaceId) connQuery = connQuery.eq("workspace_id", workspaceId);

  let logQuery = auth.ctx.client
    .from("integration_sync_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);
  if (workspaceId) logQuery = logQuery.eq("workspace_id", workspaceId);

  const [connRes, logRes] = await Promise.all([connQuery, logQuery]);
  if (connRes.error) {
    return apiV1Error("INTEGRATIONS_FETCH_FAILED", connRes.error.message, 400);
  }

  return apiV1Ok({
    providers: CONNECT_PROVIDER_CATALOG,
    connections: connRes.data ?? [],
    syncLogs: logRes.error ? [] : (logRes.data ?? []),
  });
}

/**
 * POST /api/v1/integrations
 * Initiates or completes an official OAuth / Sandbox connection to a bank or e-wallet.
 * Rejects any attempt to send PIN, OTP, or bank passwords.
 */
export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const securityCheck = assertZeroCredentialHarvesting(parsed.body);
  if (!securityCheck.safe) {
    return apiV1Error(
      "FORBIDDEN_CREDENTIAL_FIELD",
      `NUSARTA menolak field sensitif '${securityCheck.blockedField}'. PIN, password bank, dan OTP tidak boleh dikirim ke server NUSARTA.`,
      400,
    );
  }

  const workspaceId = parsed.body.workspace_id;
  const providerCode =
    typeof parsed.body.provider_code === "string"
      ? parsed.body.provider_code.trim().toUpperCase()
      : "";
  const provider = CONNECT_PROVIDER_CATALOG.find((p) => p.code === providerCode);
  if (!isValidUuid(typeof workspaceId === "string" ? workspaceId : null)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id wajib berupa UUID valid.", 400);
  }
  if (!provider) {
    return apiV1Error(
      "UNSUPPORTED_PROVIDER",
      `Penyedia '${providerCode}' belum terdaftar di katalog NUSARTA Connect.`,
      400,
    );
  }

  const accountHolder =
    typeof parsed.body.account_holder_name === "string" && parsed.body.account_holder_name.trim()
      ? parsed.body.account_holder_name.trim().slice(0, 120)
      : auth.ctx.user.email?.split("@")[0] ?? "Pemilik Akun";
  const rawAccountNumber =
    typeof parsed.body.account_number === "string" ? parsed.body.account_number : "0000";
  const currency =
    typeof parsed.body.currency === "string" && isValidCurrencyCode(parsed.body.currency)
      ? parsed.body.currency.toUpperCase()
      : "IDR";
  const integrationMode =
    parsed.body.integration_mode === "statement_import" ? "statement_import" : "sandbox";
  const rawBalance =
    typeof parsed.body.initial_sandbox_balance === "number" &&
    Number.isFinite(parsed.body.initial_sandbox_balance) &&
    parsed.body.initial_sandbox_balance >= 0
      ? parsed.body.initial_sandbox_balance
      : 0;

  const consentGrantedAt = new Date().toISOString();
  const consentExpiresAt = new Date(Date.now() + 90 * 86_400_000).toISOString();
  const opaqueVaultRef = `vault:oauth:${provider.code.toLowerCase()}:${crypto.randomUUID()}`;

  const { data, error } = await auth.ctx.client
    .from("connected_financial_accounts")
    .insert({
      workspace_id: workspaceId,
      user_id: auth.ctx.user.id,
      provider_code: provider.code,
      provider_name: provider.name,
      provider_category: provider.category,
      integration_mode: integrationMode,
      connection_status: "connected",
      account_holder_name: accountHolder,
      account_number_masked: maskAccountNumber(rawAccountNumber),
      currency,
      provider_balance: rawBalance,
      pending_reserve: 0,
      granted_scopes: provider.supportedScopes,
      token_vault_ref: opaqueVaultRef,
      consent_granted_at: consentGrantedAt,
      consent_expires_at: consentExpiresAt,
      last_synced_at: consentGrantedAt,
    })
    .select("*")
    .single();

  if (error) {
    return apiV1Error("INTEGRATION_CREATE_FAILED", error.message, 400);
  }

  return apiV1Ok({ connection: data }, 201);
}

/**
 * PATCH /api/v1/integrations
 * Updates connection status (reauthorize, sync, revoke/disconnect) without exposing tokens.
 */
export async function PATCH(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const securityCheck = assertZeroCredentialHarvesting(parsed.body);
  if (!securityCheck.safe) {
    return apiV1Error(
      "FORBIDDEN_CREDENTIAL_FIELD",
      `NUSARTA menolak field sensitif '${securityCheck.blockedField}'.`,
      400,
    );
  }

  const connectionId = parsed.body.id;
  if (!isValidUuid(typeof connectionId === "string" ? connectionId : null)) {
    return apiV1Error("INVALID_CONNECTION_ID", "id koneksi wajib berupa UUID valid.", 400);
  }

  const updates: Record<string, unknown> = {};
  if (typeof parsed.body.connection_status === "string") {
    if (!VALID_STATUSES.includes(parsed.body.connection_status as ConnectionStatus)) {
      return apiV1Error("INVALID_STATUS", "Status koneksi tidak dikenal.", 400);
    }
    updates.connection_status = parsed.body.connection_status;
    if (parsed.body.connection_status === "disconnected") {
      updates.token_vault_ref = null;
    } else if (parsed.body.connection_status === "connected") {
      updates.last_synced_at = new Date().toISOString();
      updates.consent_expires_at = new Date(Date.now() + 90 * 86_400_000).toISOString();
      updates.last_error = null;
    }
  }
  if (
    typeof parsed.body.provider_balance === "number" &&
    Number.isFinite(parsed.body.provider_balance)
  ) {
    updates.provider_balance = parsed.body.provider_balance;
    updates.last_synced_at = new Date().toISOString();
  }

  const { data, error } = await auth.ctx.client
    .from("connected_financial_accounts")
    .update(updates)
    .eq("id", connectionId)
    .select("*")
    .single();

  if (error) {
    return apiV1Error("INTEGRATION_UPDATE_FAILED", error.message, 400);
  }

  return apiV1Ok({ connection: data });
}
