/**
 * NUSARTA Enterprise Client API — Multi-Workspace, Branches & RBAC Helpers.
 * Works progressively: uses the live Supabase `workspaces` schema when migrated,
 * and gracefully synthesizes a default Personal Workspace fallback before migration.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Branch,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceType,
} from "./enterprise-types";

export function buildFallbackPersonalWorkspace(
  userId: string,
  baseCurrency = "IDR",
): Workspace {
  const now = new Date().toISOString();
  return {
    id: `personal-local-${userId}`,
    owner_id: userId,
    name: "Keuangan Pribadi",
    slug: "personal-default",
    workspace_type: "personal",
    legal_name: null,
    tax_id: null,
    base_currency: baseCurrency.toUpperCase(),
    fiscal_year_start_month: 1,
    is_default: true,
    is_archived: false,
    my_role: "owner",
    branches: [],
    created_at: now,
    updated_at: now,
  };
}

export async function fetchUserWorkspaces(
  client: SupabaseClient,
  userId: string,
  fallbackCurrency = "IDR",
): Promise<{ workspaces: Workspace[]; schemaReady: boolean }> {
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
    return {
      workspaces: [buildFallbackPersonalWorkspace(userId, fallbackCurrency)],
      schemaReady: false,
    };
  }

  const roleMap = new Map<string, WorkspaceRole>();
  if (!membersRes.error && Array.isArray(membersRes.data)) {
    for (const row of membersRes.data as Array<{
      workspace_id: string;
      role: WorkspaceRole;
    }>) {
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
    my_role: ws.owner_id === userId ? "owner" : (roleMap.get(ws.id) ?? "viewer"),
    branches: branchMap.get(ws.id) ?? [],
  }));

  if (workspaces.length === 0) {
    return {
      workspaces: [buildFallbackPersonalWorkspace(userId, fallbackCurrency)],
      schemaReady: true,
    };
  }

  return { workspaces, schemaReady: true };
}

export async function createWorkspaceRecord(
  client: SupabaseClient,
  userId: string,
  userEmail: string | null,
  input: {
    name: string;
    workspaceType: WorkspaceType;
    baseCurrency?: string;
    legalName?: string;
    taxId?: string;
  },
): Promise<Workspace> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    throw new Error("Nama workspace minimal 2 karakter.");
  }
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) +
    "-" +
    Date.now().toString(36).slice(-4);

  const { data, error } = await client
    .from("workspaces")
    .insert({
      owner_id: userId,
      name: cleanName,
      slug,
      workspace_type: input.workspaceType,
      base_currency: (input.baseCurrency || "IDR").toUpperCase(),
      legal_name: input.legalName?.trim() || null,
      tax_id: input.taxId?.trim() || null,
      is_default: false,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Gagal membuat workspace.");
  }

  const ws = data as Workspace;
  await client.from("workspace_members").upsert(
    {
      workspace_id: ws.id,
      user_id: userId,
      member_email: (userEmail ?? `${userId}@local.nusarta`).toLowerCase(),
      role: "owner",
      status: "active",
      invited_by: userId,
      joined_at: new Date().toISOString(),
    },
    { onConflict: "workspace_id,member_email" },
  );

  let branches: Branch[] = [];
  if (input.workspaceType === "business") {
    const { data: hq } = await client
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
    if (hq) branches = [hq as Branch];
  }

  return { ...ws, my_role: "owner", branches };
}

export async function fetchWorkspaceMembers(
  client: SupabaseClient,
  workspaceId: string,
): Promise<WorkspaceMember[]> {
  const { data, error } = await client
    .from("workspace_members")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data as WorkspaceMember[];
}
