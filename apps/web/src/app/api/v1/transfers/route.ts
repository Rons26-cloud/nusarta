import type { NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidCurrencyCode,
  isValidIdempotencyKey,
  isValidPositiveAmount,
  isValidUuid,
  parseJsonBody,
} from "@/lib/api-v1-server";
import {
  applyTransferLifecycleTransition,
  assertZeroCredentialHarvesting,
  calculateTransferBreakdown,
  generateNusartaTxRef,
  maskAccountNumber,
  type TransferStatus,
  type TransferType,
} from "@/lib/nusarta-connect-engine";

export const dynamic = "force-dynamic";

const VALID_TRANSFER_TYPES: readonly TransferType[] = [
  "bank_transfer",
  "ewallet_transfer",
  "internal_transfer",
  "business_payment",
  "supplier_payment",
  "customer_refund",
];

/**
 * GET /api/v1/transfers?workspace_id=<uuid>
 */
export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const workspaceId = request.nextUrl.searchParams.get("workspace_id");
  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id tidak valid.", 400);
  }

  let query = auth.ctx.client
    .from("transfer_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (workspaceId) query = query.eq("workspace_id", workspaceId);

  const { data, error } = await query;
  if (error) {
    return apiV1Error("TRANSFERS_FETCH_FAILED", error.message, 400);
  }

  return apiV1Ok({ transfers: data ?? [] });
}

/**
 * POST /api/v1/transfers
 * Creates an idempotent transfer order in `awaiting_provider_auth` or `pending` status.
 * NEVER accepts bank PIN, e-wallet PIN, or OTP.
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
      `NUSARTA melarang pengiriman field '${securityCheck.blockedField}'. Otorisasi PIN/OTP hanya dilakukan di aplikasi resmi penyedia.`,
      400,
    );
  }

  const idempotencyKey =
    request.headers.get("idempotency-key")?.trim() ??
    (typeof parsed.body.idempotency_key === "string" ? parsed.body.idempotency_key.trim() : "");
  if (!isValidIdempotencyKey(idempotencyKey)) {
    return apiV1Error(
      "IDEMPOTENCY_KEY_REQUIRED",
      "Header Idempotency-Key (16-128 karakter alfanumerik) wajib disertakan untuk mencegah transfer ganda.",
      400,
    );
  }

  const workspaceId = parsed.body.workspace_id;
  if (!isValidUuid(typeof workspaceId === "string" ? workspaceId : null)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id wajib berupa UUID valid.", 400);
  }

  // Deduplication check via (workspace_id, idempotency_key)
  const existing = await auth.ctx.client
    .from("transfer_orders")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (existing.data) {
    return apiV1Ok({ transfer: existing.data, idempotentReplay: true }, 200);
  }

  const transferType =
    typeof parsed.body.transfer_type === "string" &&
    VALID_TRANSFER_TYPES.includes(parsed.body.transfer_type as TransferType)
      ? (parsed.body.transfer_type as TransferType)
      : "bank_transfer";

  const amount = parsed.body.amount;
  const adminFee =
    typeof parsed.body.admin_fee === "number" &&
    Number.isFinite(parsed.body.admin_fee) &&
    parsed.body.admin_fee >= 0
      ? parsed.body.admin_fee
      : 0;

  if (!isValidPositiveAmount(amount)) {
    return apiV1Error("INVALID_AMOUNT", "Nominal transfer harus lebih besar dari 0.", 400);
  }

  const currency =
    typeof parsed.body.currency === "string" && isValidCurrencyCode(parsed.body.currency)
      ? parsed.body.currency.toUpperCase()
      : "IDR";
  const recipientName =
    typeof parsed.body.recipient_name === "string" ? parsed.body.recipient_name.trim() : "";
  const recipientProvider =
    typeof parsed.body.recipient_provider === "string"
      ? parsed.body.recipient_provider.trim().toUpperCase()
      : "BANK";
  const sourceAccountName =
    typeof parsed.body.source_account_name === "string"
      ? parsed.body.source_account_name.trim()
      : "Rekening Utama";
  const sourceProviderCode =
    typeof parsed.body.source_provider_code === "string"
      ? parsed.body.source_provider_code.trim().toUpperCase()
      : "SANDBOX";
  const rawRecipientAccount =
    typeof parsed.body.recipient_account === "string" ? parsed.body.recipient_account : "0000";

  if (!recipientName) {
    return apiV1Error("RECIPIENT_REQUIRED", "Nama penerima wajib diisi.", 400);
  }

  const breakdown = calculateTransferBreakdown(amount, adminFee, transferType);
  const nusartaTxRef = generateNusartaTxRef("NSR");

  const { data, error } = await auth.ctx.client
    .from("transfer_orders")
    .insert({
      workspace_id: workspaceId,
      user_id: auth.ctx.user.id,
      idempotency_key: idempotencyKey,
      nusarta_tx_ref: nusartaTxRef,
      transfer_type: transferType,
      integration_mode: "sandbox",
      source_connection_id: isValidUuid(
        typeof parsed.body.source_connection_id === "string"
          ? parsed.body.source_connection_id
          : null,
      )
        ? parsed.body.source_connection_id
        : null,
      source_account_id: isValidUuid(
        typeof parsed.body.source_account_id === "string" ? parsed.body.source_account_id : null,
      )
        ? parsed.body.source_account_id
        : null,
      source_account_name: sourceAccountName,
      source_provider_code: sourceProviderCode,
      recipient_name: recipientName,
      recipient_provider: recipientProvider,
      recipient_account_masked: maskAccountNumber(rawRecipientAccount),
      amount: breakdown.amount,
      admin_fee: breakdown.adminFee,
      total_debit: breakdown.totalDebit,
      currency,
      note: typeof parsed.body.note === "string" ? parsed.body.note.slice(0, 240) : null,
      status: "awaiting_provider_auth",
      provider_auth_url: `https://sandbox.nusarta.com/provider-auth/${sourceProviderCode.toLowerCase()}?ref=${nusartaTxRef}`,
    })
    .select("*")
    .single();

  if (error) {
    return apiV1Error("TRANSFER_CREATE_FAILED", error.message, 400);
  }

  return apiV1Ok({ transfer: data, breakdown }, 201);
}

/**
 * PATCH /api/v1/transfers
 * Applies provider confirmation lifecycle transition (`pending` | `succeeded` | `failed` | `reversed`).
 */
export async function PATCH(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const securityCheck = assertZeroCredentialHarvesting(parsed.body);
  if (!securityCheck.safe) {
    return apiV1Error("FORBIDDEN_CREDENTIAL_FIELD", "Field kredensial sensitif ditolak.", 400);
  }

  const transferId = parsed.body.id;
  const nextStatus = parsed.body.status as TransferStatus;
  if (!isValidUuid(typeof transferId === "string" ? transferId : null)) {
    return apiV1Error("INVALID_TRANSFER_ID", "id transfer tidak valid.", 400);
  }
  if (!["pending", "succeeded", "failed", "reversed"].includes(nextStatus)) {
    return apiV1Error("INVALID_STATUS", "Status transfer target tidak valid.", 400);
  }

  const existing = await auth.ctx.client
    .from("transfer_orders")
    .select("*")
    .eq("id", transferId)
    .single();
  if (existing.error || !existing.data) {
    return apiV1Error("TRANSFER_NOT_FOUND", "Order transfer tidak ditemukan.", 404);
  }

  let transition;
  try {
    transition = applyTransferLifecycleTransition(
      0,
      0,
      existing.data.status as TransferStatus,
      nextStatus,
      Number(existing.data.total_debit),
    );
  } catch (err) {
    return apiV1Error(
      "INVALID_STATE_TRANSITION",
      err instanceof Error ? err.message : "Transisi status transfer tidak diperbolehkan.",
      409,
    );
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = {
    status: transition.nextStatus,
  };
  if (nextStatus === "pending") {
    updates.authorized_at = nowIso;
  } else if (nextStatus === "succeeded") {
    updates.settled_at = nowIso;
    updates.provider_tx_id =
      typeof parsed.body.provider_tx_id === "string" && parsed.body.provider_tx_id.trim()
        ? parsed.body.provider_tx_id.trim()
        : `${existing.data.source_provider_code}-${Date.now().toString(36).toUpperCase()}`;
    updates.provider_reference_no =
      typeof parsed.body.provider_reference_no === "string" &&
      parsed.body.provider_reference_no.trim()
        ? parsed.body.provider_reference_no.trim()
        : `REF-${Date.now().toString().slice(-10)}`;
  } else if (nextStatus === "failed") {
    updates.failure_reason =
      typeof parsed.body.failure_reason === "string"
        ? parsed.body.failure_reason.slice(0, 240)
        : "Ditolak atau dibatalkan oleh penyedia pembayaran.";
  } else if (nextStatus === "reversed") {
    updates.reversed_at = nowIso;
  }

  const { data, error } = await auth.ctx.client
    .from("transfer_orders")
    .update(updates)
    .eq("id", transferId)
    .select("*")
    .single();

  if (error) {
    return apiV1Error("TRANSFER_UPDATE_FAILED", error.message, 400);
  }

  return apiV1Ok({ transfer: data, transition });
}
