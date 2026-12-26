import { type NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidCurrencyCode,
  isValidWorkspaceType,
  parseJsonBody,
  sanitizeWorkspaceSlug,
} from "@/lib/api-v1-server";
import type { Branch, Workspace, WorkspaceRole } from "@/lib/enterprise-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client, user } = auth.ctx;

  const [wsRes, membersRes, branchesRes] = await Promise.all([
    client
      .from("workspaces")
      .select("*")
      .eq("is_archived", false)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true }),
    client
      .from("workspace_members")
      .select("workspace_id, role, status")
      .eq("status", "active"),
    client
      .from("branches")
      .select("*")
      .eq("is_active", true)
      .order("is_headquarters", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  if (wsRes.error) {
    // Graceful pre-migration response so clients never crash before SQL migration runs
    return apiV1Ok({
      workspaces: [],
      migrationRequired: true,
      message: "Jalankan migrasi 20261226000001_enterprise_workspaces_rbac.sql untuk mengaktifkan Multi-Workspace.",
    });
  }

  const roleMap = new Map<string, WorkspaceRole>();
  if (!membersRes.error && Array.isArray(membersRes.data)) {
    for (const row of membersRes.data as Array<{ workspace_id: string; role: WorkspaceRole }>) {
      roleMap.set(row.workspace_id, row.role);
    }
  }

  const branchMap = new Map<string, Branch[]>();
  if (!branchesRes.error && Array.isArray(branchesRes.data)) {
    for (const branch of branchesRes.data as Branch[]) {
      const list = branchMap.get(branch.workspace_id) ?? [];
      list.push(branch);
      branchMap.set(branch.workspace_id, list);
    }
  }

  const workspaces: Workspace[] = ((wsRes.data ?? []) as Workspace[]).map((ws) => ({
    ...ws,
    my_role: ws.owner_id === user.id ? "owner" : (roleMap.get(ws.id) ?? "viewer"),
    branches: branchMap.get(ws.id) ?? [],
  }));

  return apiV1Ok({
    workspaces,
    migrationRequired: false,
  });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { client, user } = auth.ctx;
  const body = parsed.body;

  const rawName = typeof body.name === "string" ? body.name.trim() : "";
  if (rawName.length < 2 || rawName.length > 120) {
    return apiV1Error("INVALID_NAME", "Nama workspace wajib 2–120 karakter.", 400);
  }

  const rawType = body.workspace_type ?? "business";
  if (!isValidWorkspaceType(rawType)) {
    return apiV1Error(
      "INVALID_WORKSPACE_TYPE",
      "workspace_type harus salah satu dari: personal, family, business.",
      400,
    );
  }

  const rawCurrency =
    typeof body.base_currency === "string" ? body.base_currency.trim().toUpperCase() : "IDR";
  if (!isValidCurrencyCode(rawCurrency)) {
    return apiV1Error(
      "INVALID_CURRENCY",
      "base_currency harus kode mata uang ISO-4217 3 huruf (mis. IDR, USD, SGD).",
      400,
    );
  }

  const legalName =
    typeof body.legal_name === "string" && body.legal_name.trim().length > 0
      ? body.legal_name.trim().slice(0, 160)
      : null;
  const taxId =
    typeof body.tax_id === "string" && body.tax_id.trim().length > 0
      ? body.tax_id.trim().slice(0, 48)
      : null;
  const fiscalMonth =
    typeof body.fiscal_year_start_month === "number" &&
    Number.isInteger(body.fiscal_year_start_month) &&
    body.fiscal_year_start_month >= 1 &&
    body.fiscal_year_start_month <= 12
      ? body.fiscal_year_start_month
      : 1;

  const slug = sanitizeWorkspaceSlug(
    typeof body.slug === "string" && body.slug.trim().length >= 2
      ? body.slug
      : `${rawName}-${Date.now().toString(36).slice(-4)}`,
  );

  const { data: created, error: createErr } = await client
    .from("workspaces")
    .insert({
      owner_id: user.id,
      name: rawName,
      slug,
      workspace_type: rawType,
      legal_name: legalName,
      tax_id: taxId,
      base_currency: rawCurrency,
      fiscal_year_start_month: fiscalMonth,
      is_default: false,
    })
    .select("*")
    .single();

  if (createErr || !created) {
    return apiV1Error(
      "WORKSPACE_CREATE_FAILED",
      createErr?.message ?? "Gagal membuat workspace baru.",
      400,
    );
  }

  const ws = created as Workspace;
  const ownerEmail = (user.email ?? `${user.id}@local.nusarta`).toLowerCase();

  await client.from("workspace_members").upsert(
    {
      workspace_id: ws.id,
      user_id: user.id,
      member_email: ownerEmail,
      role: "owner",
      status: "active",
      invited_by: user.id,
      joined_at: new Date().toISOString(),
    },
    { onConflict: "workspace_id,member_email" },
  );

  let createdBranches: Branch[] = [];
  if (rawType === "business") {
    const { data: hqBranch } = await client
      .from("branches")
      .insert({
        workspace_id: ws.id,
        code: "HQ",
        name: "Kantor Pusat",
        is_headquarters: true,
        is_active: true,
      })
      .select("*")
      .maybeSingle();
    if (hqBranch) createdBranches = [hqBranch as Branch];
  }

  return apiV1Ok(
    {
      workspace: {
        ...ws,
        my_role: "owner" as WorkspaceRole,
        branches: createdBranches,
      },
    },
    201,
  );
}
