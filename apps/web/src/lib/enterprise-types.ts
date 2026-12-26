/**
 * NUSARTA Enterprise Domain Types — Phase 2 Multi-Workspace, RBAC & API v1.
 */

export type WorkspaceType = "personal" | "family" | "business";

export type WorkspaceRole =
  | "owner"
  | "admin"
  | "accountant"
  | "finance_staff"
  | "family_member"
  | "viewer";

export type WorkspaceMemberStatus = "active" | "invited" | "revoked";

export interface Workspace {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  workspace_type: WorkspaceType;
  legal_name: string | null;
  tax_id: string | null;
  base_currency: string;
  fiscal_year_start_month: number;
  is_default: boolean;
  is_archived: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  /** Caller's effective role in this workspace (derived from owner_id or workspace_members) */
  my_role?: WorkspaceRole;
  branches?: Branch[];
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string | null;
  member_email: string;
  role: WorkspaceRole;
  status: WorkspaceMemberStatus;
  invited_by: string | null;
  joined_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Branch {
  id: string;
  workspace_id: string;
  code: string;
  name: string;
  city: string | null;
  address: string | null;
  is_headquarters: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApiV1Meta {
  version: "v1";
  requestId: string;
  timestamp: string;
}

export interface ApiV1Success<T> {
  ok: true;
  data: T;
  meta: ApiV1Meta;
}

export interface ApiV1Error {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ApiV1Meta;
}

export const WORKSPACE_TYPES: readonly WorkspaceType[] = [
  "personal",
  "family",
  "business",
] as const;

export const WORKSPACE_ROLES: readonly WorkspaceRole[] = [
  "owner",
  "admin",
  "accountant",
  "finance_staff",
  "family_member",
  "viewer",
] as const;

export const WORKSPACE_WRITE_ROLES: readonly WorkspaceRole[] = [
  "owner",
  "admin",
  "accountant",
  "finance_staff",
  "family_member",
] as const;
