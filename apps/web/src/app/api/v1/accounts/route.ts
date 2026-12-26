import { type NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidCurrencyCode,
  isValidUuid,
  parseJsonBody,
} from "@/lib/api-v1-server";

export const dynamic = "force-dynamic";

const ALLOWED_ACCOUNT_TYPES = new Set(["cash", "bank", "ewallet", "custom"]);

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client, user } = auth.ctx;
  const workspaceId = request.nextUrl.searchParams.get("workspace_id");
  const includeArchived = request.nextUrl.searchParams.get("include_archived") === "true";

  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }

  let query = client
    .from("accounts")
    .select("*")
    .eq("user_id", user.id)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: true });

  if (!includeArchived) {
    query = query.eq("is_archived", false);
  }
  if (workspaceId) {
    query = query.eq("workspace_id", workspaceId);
  }

  const { data, error } = await query;
  if (error) {
    return apiV1Error("ACCOUNTS_FETCH_FAILED", error.message, 400);
  }

  const accounts = data ?? [];
  const totalBalance = accounts.reduce(
    (sum, acc) => sum + (typeof acc.balance === "number" ? acc.balance : Number(acc.balance ?? 0)),
    0,
  );

  return apiV1Ok({
    accounts,
    summary: {
      count: accounts.length,
      totalBalance,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { client, user } = auth.ctx;
  const body = parsed.body;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 1 || name.length > 100) {
    return apiV1Error("INVALID_NAME", "Nama akun wajib 1–100 karakter.", 400);
  }

  const accountType = typeof body.type === "string" ? body.type.trim().toLowerCase() : "cash";
  if (!ALLOWED_ACCOUNT_TYPES.has(accountType)) {
    return apiV1Error(
      "INVALID_ACCOUNT_TYPE",
      "type harus salah satu dari: cash, bank, ewallet, custom.",
      400,
    );
  }

  const currency =
    typeof body.currency_code === "string" ? body.currency_code.trim().toUpperCase() : "IDR";
  if (!isValidCurrencyCode(currency)) {
    return apiV1Error("INVALID_CURRENCY", "Kode mata uang harus ISO-4217 3 huruf.", 400);
  }

  const openingBalance =
    typeof body.opening_balance === "number" && Number.isFinite(body.opening_balance)
      ? body.opening_balance
      : 0;
  if (openingBalance < 0 || openingBalance > 100_000_000_000_000) {
    return apiV1Error("INVALID_BALANCE", "Saldo awal harus >= 0 dan dalam batas wajar.", 400);
  }

  const workspaceId = typeof body.workspace_id === "string" ? body.workspace_id.trim() : null;
  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }

  const branchId = typeof body.branch_id === "string" ? body.branch_id.trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    return apiV1Error("INVALID_BRANCH_ID", "branch_id harus berupa UUID valid.", 400);
  }

  const basePayload = {
    user_id: user.id,
    name,
    display_name: name,
    type: accountType,
    balance: openingBalance,
    opening_balance: openingBalance,
    currency_code: currency,
    connection_type: "manual",
    connection_status: "manual",
    is_linked: false,
  };

  const extendedPayload = {
    ...basePayload,
    ...(workspaceId ? { workspace_id: workspaceId } : {}),
    ...(branchId ? { branch_id: branchId } : {}),
  };

  let res = await client.from("accounts").insert(extendedPayload).select("*").single();
  if (res.error && (workspaceId || branchId)) {
    // Graceful fallback if workspace_id/branch_id columns have not been migrated yet
    res = await client.from("accounts").insert(basePayload).select("*").single();
  }

  if (res.error || !res.data) {
    return apiV1Error("ACCOUNT_CREATE_FAILED", res.error?.message ?? "Gagal membuat akun.", 400);
  }

  return apiV1Ok({ account: res.data }, 201);
}
