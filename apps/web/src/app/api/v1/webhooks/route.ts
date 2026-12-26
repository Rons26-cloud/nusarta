import type { NextRequest } from "next/server";
import { apiV1Error, apiV1Ok } from "@/lib/api-v1-server";
import { verifyWebhookSignature } from "@/lib/nusarta-connect-engine";

export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 65_536;

/**
 * POST /api/v1/webhooks
 * Verifies HMAC-SHA256 provider webhook signature (`X-Nusarta-Signature: sha256=<hex>`).
 * Rejects unsigned or tampered webhooks with HTTP 401 before processing any payload.
 */
export async function POST(request: NextRequest) {
  const signatureHeader = request.headers.get("x-nusarta-signature")?.trim() ?? "";
  const providerCode = (request.headers.get("x-nusarta-provider") ?? "SANDBOX")
    .trim()
    .toUpperCase()
    .slice(0, 32);

  if (!signatureHeader) {
    return apiV1Error(
      "WEBHOOK_SIGNATURE_MISSING",
      "Header X-Nusarta-Signature (HMAC-SHA256) wajib disertakan.",
      401,
    );
  }

  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    return apiV1Error("INVALID_BODY", "Body webhook tidak dapat dibaca.", 400);
  }

  if (!rawBody || rawBody.length > MAX_WEBHOOK_BYTES) {
    return apiV1Error("PAYLOAD_INVALID_SIZE", "Ukuran payload webhook tidak valid.", 413);
  }

  const webhookSecret = process.env.NUSARTA_WEBHOOK_SECRET?.trim() ?? "";
  if (!webhookSecret) {
    return apiV1Error(
      "WEBHOOK_SECRET_NOT_CONFIGURED",
      "NUSARTA_WEBHOOK_SECRET belum dikonfigurasi pada environment server.",
      503,
    );
  }

  const valid = await verifyWebhookSignature(rawBody, signatureHeader, webhookSecret);
  if (!valid) {
    return apiV1Error(
      "WEBHOOK_SIGNATURE_INVALID",
      "Signature HMAC-SHA256 webhook tidak valid.",
      401,
    );
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return apiV1Error("INVALID_JSON", "Payload webhook harus berupa objek JSON.", 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return apiV1Error("INVALID_JSON", "Format JSON webhook tidak valid.", 400);
  }

  const eventId = typeof payload.event_id === "string" ? payload.event_id.trim() : "";
  const eventType = typeof payload.event_type === "string" ? payload.event_type.trim() : "";
  if (!eventId || !eventType) {
    return apiV1Error(
      "MISSING_EVENT_FIELDS",
      "Field event_id dan event_type wajib ada pada payload webhook.",
      400,
    );
  }

  return apiV1Ok({
    accepted: true,
    verified: true,
    provider: providerCode,
    eventId,
    eventType,
    receivedAt: new Date().toISOString(),
  });
}
