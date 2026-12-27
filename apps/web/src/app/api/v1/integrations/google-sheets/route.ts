import type { NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  parseJsonBody,
} from "@/lib/api-v1-server";
import { isValidGoogleAppsScriptUrl } from "@/lib/google-sheets-sync";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/integrations/google-sheets
 * Authenticated server-side bridge that forwards a user's workspace sync payload
 * strictly to their own Google Apps Script Web App (`https://script.google.com/macros/s/.../exec`).
 * Enforces Bearer JWT auth and strict SSRF URL allow-listing.
 */
export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, 512_000);
  if (!parsed.ok) return parsed.response;

  const webhookUrl =
    typeof parsed.body.webhook_url === "string" ? parsed.body.webhook_url.trim() : "";
  if (!isValidGoogleAppsScriptUrl(webhookUrl)) {
    return apiV1Error(
      "INVALID_GOOGLE_SHEETS_WEBHOOK",
      "URL Web App harus berupa link resmi Google Apps Script (https://script.google.com/macros/s/.../exec).",
      400,
    );
  }

  const payload = parsed.body.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return apiV1Error("INVALID_PAYLOAD", "Payload sinkronisasi Google Sheets tidak valid.", 400);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return apiV1Error(
        "GOOGLE_SHEETS_PUSH_FAILED",
        `Google Apps Script merespons HTTP ${response.status}. Pastikan akses Web App disetel ke "Anyone" (Siapa saja).`,
        502,
      );
    }

    let remoteData: Record<string, unknown> = {};
    try {
      remoteData = (await response.json()) as Record<string, unknown>;
    } catch {
      remoteData = { ok: true };
    }

    if (remoteData.ok === false) {
      return apiV1Error(
        "GOOGLE_SHEETS_SCRIPT_ERROR",
        String(remoteData.error || "Script Google Sheets melaporkan error."),
        502,
      );
    }

    return apiV1Ok({
      synced: true,
      syncedAt: new Date().toISOString(),
      remote: remoteData,
    });
  } catch (err) {
    return apiV1Error(
      "GOOGLE_SHEETS_NETWORK_ERROR",
      err instanceof Error
        ? `Gagal menghubungi Google Sheets: ${err.message}`
        : "Gagal menghubungi Google Sheets.",
      502,
    );
  }
}
