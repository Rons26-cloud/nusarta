/**
 * NUSARTA Enterprise REST API v1 — Server-side Auth, Validation & Envelope Helpers.
 *
 * Security invariants:
 * - Always authenticates caller via Supabase JWT (`Authorization: Bearer <jwt>`).
 * - Creates a per-request Supabase client forwarding caller JWT so Postgres RLS
 *   strictly enforces `auth.uid()` and `has_workspace_role()` — NEVER bypasses RLS.
 * - Rejects malformed UUIDs, invalid ISO-4217 currencies, oversized/negative amounts,
 *   and malformed `Idempotency-Key` headers.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { getSupabaseAnonKey, getSupabaseUrl } from "./supabase";
import {
  WORKSPACE_TYPES,
  type ApiV1Error,
  type ApiV1Meta,
  type ApiV1Success,
  type WorkspaceType,
} from "./enterprise-types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_CURRENCY_REGEX = /^[A-Z]{3}$/;
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{16,128}$/;
const MAX_MONETARY_AMOUNT = 100_000_000_000_000;

export function buildApiV1Meta(requestId?: string): ApiV1Meta {
  const id =
    requestId ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `req-${Date.now()}`);
  return {
    version: "v1",
    requestId: id,
    timestamp: new Date().toISOString(),
  };
}

function baseHeaders(requestId: string): Record<string, string> {
  return {
    "Cache-Control": "private, no-store, max-age=0, must-revalidate",
    Pragma: "no-cache",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-API-Version": "v1",
    "X-Request-Id": requestId,
  };
}

export function apiV1Ok<T>(
  data: T,
  status = 200,
  extraHeaders?: Record<string, string>,
): NextResponse<ApiV1Success<T>> {
  const meta = buildApiV1Meta();
  return NextResponse.json(
    { ok: true, data, meta },
    {
      status,
      headers: { ...baseHeaders(meta.requestId), ...extraHeaders },
    },
  );
}

export function apiV1Error(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
): NextResponse<ApiV1Error> {
  const meta = buildApiV1Meta();
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
      meta,
    },
    {
      status,
      headers: baseHeaders(meta.requestId),
    },
  );
}

export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.trim().match(/^Bearer\s+(\S{20,4096})$/i);
  return match ? match[1] : null;
}

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isValidCurrencyCode(value: string | null | undefined): value is string {
  return typeof value === "string" && ISO_CURRENCY_REGEX.test(value.trim().toUpperCase());
}

export function isValidIdempotencyKey(value: string | null | undefined): value is string {
  return typeof value === "string" && IDEMPOTENCY_KEY_REGEX.test(value.trim());
}

export function isValidWorkspaceType(value: unknown): value is WorkspaceType {
  return (
    typeof value === "string" &&
    (WORKSPACE_TYPES as readonly string[]).includes(value.trim().toLowerCase())
  );
}

export function isValidPositiveAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= MAX_MONETARY_AMOUNT
  );
}

export function sanitizeWorkspaceSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned.length >= 2 ? cleaned : `ws-${Date.now().toString(36)}`;
}

export interface AuthenticatedApiContext {
  client: SupabaseClient;
  user: User;
  token: string;
}

/**
 * Verifies the caller's Supabase Bearer JWT and returns a user-scoped Supabase client
 * where Postgres RLS enforces `auth.uid()` on every query.
 */
export async function authenticateApiV1Request(
  request: NextRequest,
): Promise<
  | { ok: true; ctx: AuthenticatedApiContext }
  | { ok: false; response: NextResponse<ApiV1Error> }
> {
  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) {
    return {
      ok: false,
      response: apiV1Error(
        "AUTHENTICATION_REQUIRED",
        "Header Authorization: Bearer <access_token> wajib disertakan.",
        401,
      ),
    };
  }

  const supabaseUrl = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!supabaseUrl || !anonKey) {
    return {
      ok: false,
      response: apiV1Error(
        "SERVICE_UNCONFIGURED",
        "Konfigurasi layanan autentikasi belum tersedia.",
        503,
      ),
    };
  }

  const client = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return {
      ok: false,
      response: apiV1Error(
        "INVALID_TOKEN",
        "Sesi atau token autentikasi tidak valid atau telah kedaluwarsa.",
        401,
      ),
    };
  }

  return {
    ok: true,
    ctx: { client, user: data.user, token },
  };
}

export async function parseJsonBody(
  request: NextRequest,
  maxBytes = 65_536,
): Promise<
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: NextResponse<ApiV1Error> }
> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return {
      ok: false,
      response: apiV1Error(
        "UNSUPPORTED_MEDIA_TYPE",
        "Content-Type harus application/json.",
        415,
      ),
    };
  }
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) {
      return {
        ok: false,
        response: apiV1Error("PAYLOAD_TOO_LARGE", "Ukuran payload melebihi batas.", 413),
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: apiV1Error("INVALID_JSON", "Payload JSON harus berupa objek.", 400),
      };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: apiV1Error("INVALID_JSON", "Format JSON tidak valid.", 400),
    };
  }
}
