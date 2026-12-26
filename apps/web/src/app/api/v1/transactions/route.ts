import { type NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidIdempotencyKey,
  isValidPositiveAmount,
  isValidUuid,
  parseJsonBody,
} from "@/lib/api-v1-server";

export const dynamic = "force-dynamic";

const ALLOWED_KINDS = new Set(["income", "expense"]);

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client, user } = auth.ctx;
  const sp = request.nextUrl.searchParams;
  const workspaceId = sp.get("workspace_id");
  const accountId = sp.get("account_id");
  const kind = sp.get("kind");
  const from = sp.get("from");
  const to = sp.get("to");
  const rawLimit = Number(sp.get("limit") ?? "100");
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 500) : 100;

  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }
  if (accountId && !isValidUuid(accountId)) {
    return apiV1Error("INVALID_ACCOUNT_ID", "account_id harus berupa UUID valid.", 400);
  }
  if (kind && !["income", "expense", "transfer"].includes(kind)) {
    return apiV1Error("INVALID_KIND", "kind harus income, expense, atau transfer.", 400);
  }

  let query = client
    .from("transactions")
    .select("*")
    .eq("user_id", user.id)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  if (accountId) query = query.eq("account_id", accountId);
  if (kind) query = query.eq("kind", kind);
  if (from && !Number.isNaN(Date.parse(from))) query = query.gte("occurred_at", from);
  if (to && !Number.isNaN(Date.parse(to))) query = query.lte("occurred_at", to);

  const { data, error } = await query;
  if (error) {
    return apiV1Error("TRANSACTIONS_FETCH_FAILED", error.message, 400);
  }

  return apiV1Ok({
    transactions: data ?? [],
    count: (data ?? []).length,
    limit,
  });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { client, user } = auth.ctx;
  const body = parsed.body;

  const headerIdem = request.headers.get("idempotency-key")?.trim();
  const bodyIdem =
    typeof body.client_idempotency_key === "string" ? body.client_idempotency_key.trim() : null;
  const idempotencyKey = headerIdem || bodyIdem || null;

  if (idempotencyKey && !isValidIdempotencyKey(idempotencyKey)) {
    return apiV1Error(
      "INVALID_IDEMPOTENCY_KEY",
      "Idempotency-Key harus 16–128 karakter alfanumerik/._:-.",
      400,
    );
  }

  const accountId = typeof body.account_id === "string" ? body.account_id.trim() : "";
  if (!isValidUuid(accountId)) {
    return apiV1Error("INVALID_ACCOUNT_ID", "account_id wajib berupa UUID valid.", 400);
  }

  const kind = typeof body.kind === "string" ? body.kind.trim().toLowerCase() : "";
  if (!ALLOWED_KINDS.has(kind)) {
    return apiV1Error("INVALID_KIND", "kind harus income atau expense.", 400);
  }

  const amount = typeof body.amount === "number" ? body.amount : Number(body.amount);
  if (!isValidPositiveAmount(amount)) {
    return apiV1Error(
      "INVALID_AMOUNT",
      "Nominal transaksi harus lebih dari 0 dan tidak melebihi batas maksimum.",
      400,
    );
  }

  const categoryId = typeof body.category_id === "string" ? body.category_id.trim() : null;
  if (categoryId && !isValidUuid(categoryId)) {
    return apiV1Error("INVALID_CATEGORY_ID", "category_id harus berupa UUID valid.", 400);
  }

  const workspaceId = typeof body.workspace_id === "string" ? body.workspace_id.trim() : null;
  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }

  const branchId = typeof body.branch_id === "string" ? body.branch_id.trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    return apiV1Error("INVALID_BRANCH_ID", "branch_id harus berupa UUID valid.", 400);
  }

  const title =
    typeof body.title === "string" && body.title.trim().length > 0
      ? body.title.trim().slice(0, 120)
      : null;
  const note =
    typeof body.note === "string" && body.note.trim().length > 0
      ? body.note.trim().slice(0, 500)
      : null;
  const occurredAt =
    typeof body.occurred_at === "string" && !Number.isNaN(Date.parse(body.occurred_at))
      ? new Date(body.occurred_at).toISOString()
      : new Date().toISOString();

  // Duplicate check by client_idempotency_key (prevents double-recording on retries)
  if (idempotencyKey) {
    const existingRes = await client
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("client_idempotency_key", idempotencyKey)
      .maybeSingle();

    if (!existingRes.error && existingRes.data) {
      return apiV1Ok(
        { transaction: existingRes.data, idempotentReplay: true },
        200,
        { "Idempotency-Replayed": "true" },
      );
    }
  }

  const basePayload = {
    user_id: user.id,
    account_id: accountId,
    category_id: categoryId,
    kind,
    source: "manual",
    amount,
    title,
    note,
    status: "completed",
    occurred_at: occurredAt,
  };

  const extendedPayload = {
    ...basePayload,
    ...(workspaceId ? { workspace_id: workspaceId } : {}),
    ...(branchId ? { branch_id: branchId } : {}),
    ...(idempotencyKey ? { client_idempotency_key: idempotencyKey } : {}),
  };

  let res = await client.from("transactions").insert(extendedPayload).select("*").single();
  if (res.error && (workspaceId || branchId || idempotencyKey)) {
    // Handle unique-violation race on idempotency key cleanly
    if (res.error.code === "23505" && idempotencyKey) {
      const replay = await client
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("client_idempotency_key", idempotencyKey)
        .maybeSingle();
      if (!replay.error && replay.data) {
        return apiV1Ok(
          { transaction: replay.data, idempotentReplay: true },
          200,
          { "Idempotency-Replayed": "true" },
        );
      }
    }
    // Graceful fallback if new columns are not yet migrated on DB
    if (res.error.code !== "23505") {
      res = await client.from("transactions").insert(basePayload).select("*").single();
    }
  }

  if (res.error || !res.data) {
    return apiV1Error(
      "TRANSACTION_CREATE_FAILED",
      res.error?.message ?? "Gagal mencatat transaksi.",
      400,
    );
  }

  return apiV1Ok({ transaction: res.data, idempotentReplay: false }, 201);
}
