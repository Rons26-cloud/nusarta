import { type NextRequest } from "next/server";
import { apiV1Ok, authenticateApiV1Request } from "@/lib/api-v1-server";
import type { Workspace } from "@/lib/enterprise-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client, user } = auth.ctx;

  const [profileRes, workspacesRes] = await Promise.all([
    client
      .from("profiles")
      .select("id, email, display_name, username, avatar_url, currency_code, country_code, language_code")
      .eq("id", user.id)
      .maybeSingle(),
    client
      .from("workspaces")
      .select("id, owner_id, name, slug, workspace_type, base_currency, is_default, is_archived, created_at, updated_at")
      .eq("is_archived", false)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true }),
  ]);

  const workspaces: Workspace[] =
    !workspacesRes.error && Array.isArray(workspacesRes.data)
      ? (workspacesRes.data as Workspace[])
      : [];

  return apiV1Ok({
    user: {
      id: user.id,
      email: user.email ?? null,
      emailConfirmed: Boolean(user.email_confirmed_at),
      aal: (user as { aal?: string }).aal ?? "aal1",
      lastSignInAt: user.last_sign_in_at ?? null,
    },
    profile: profileRes.error ? null : profileRes.data,
    workspacesCount: workspaces.length,
    workspaces,
    enterpriseSchemaReady: !workspacesRes.error,
  });
}
