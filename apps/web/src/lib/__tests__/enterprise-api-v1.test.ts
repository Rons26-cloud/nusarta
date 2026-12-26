// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  extractBearerToken,
  isValidCurrencyCode,
  isValidIdempotencyKey,
  isValidPositiveAmount,
  isValidUuid,
  isValidWorkspaceType,
  sanitizeWorkspaceSlug,
} from "../api-v1-server";
import { isAllowedHttpMethodForPath } from "../security-guard";
import {
  clearOfflineQueue,
  enqueueOfflineTransaction,
  loadOfflineQueue,
} from "../offline-queue";

describe("Phase 2 Enterprise API v1 security & validation", () => {
  it("restricts write HTTP methods strictly to /api/v1/* while blocking unsafe methods everywhere", () => {
    // Web pages & legacy routes remain strictly read-only
    expect(isAllowedHttpMethodForPath("GET", "/")).toBe(true);
    expect(isAllowedHttpMethodForPath("POST", "/")).toBe(false);
    expect(isAllowedHttpMethodForPath("POST", "/login")).toBe(false);
    expect(isAllowedHttpMethodForPath("DELETE", "/app")).toBe(false);
    expect(isAllowedHttpMethodForPath("POST", "/api/device-context")).toBe(false);
    expect(isAllowedHttpMethodForPath("POST", "/api/fx-history")).toBe(false);

    // Versioned /api/v1/* allows standard REST verbs
    expect(isAllowedHttpMethodForPath("GET", "/api/v1/workspaces")).toBe(true);
    expect(isAllowedHttpMethodForPath("POST", "/api/v1/workspaces")).toBe(true);
    expect(isAllowedHttpMethodForPath("PATCH", "/api/v1/accounts")).toBe(true);
    expect(isAllowedHttpMethodForPath("PUT", "/api/v1/transactions")).toBe(true);
    expect(isAllowedHttpMethodForPath("DELETE", "/api/v1/transactions")).toBe(true);

    // Dangerous verbs stay blocked everywhere
    expect(isAllowedHttpMethodForPath("TRACE", "/api/v1/workspaces")).toBe(false);
    expect(isAllowedHttpMethodForPath("CONNECT", "/api/v1/workspaces")).toBe(false);
  });

  it("extracts valid Bearer JWT tokens and rejects missing or malformed headers", () => {
    const validJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig";
    expect(extractBearerToken(`Bearer ${validJwt}`)).toBe(validJwt);
    expect(extractBearerToken(`bearer ${validJwt}`)).toBe(validJwt);
    expect(extractBearerToken("Basic abcdef123456789012345")).toBeNull();
    expect(extractBearerToken("Bearer short")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });

  it("validates UUIDs, ISO-4217 currency codes, idempotency keys, workspace types, and monetary bounds", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);

    expect(isValidCurrencyCode("IDR")).toBe(true);
    expect(isValidCurrencyCode("usd")).toBe(true);
    expect(isValidCurrencyCode("ID")).toBe(false);
    expect(isValidCurrencyCode("123")).toBe(false);

    expect(isValidIdempotencyKey("offline-550e8400-e29b-41d4-a716")).toBe(true);
    expect(isValidIdempotencyKey("short")).toBe(false);
    expect(isValidIdempotencyKey("has spaces invalid key here")).toBe(false);

    expect(isValidWorkspaceType("personal")).toBe(true);
    expect(isValidWorkspaceType("family")).toBe(true);
    expect(isValidWorkspaceType("business")).toBe(true);
    expect(isValidWorkspaceType("admin")).toBe(false);

    expect(isValidPositiveAmount(250000)).toBe(true);
    expect(isValidPositiveAmount(0)).toBe(false);
    expect(isValidPositiveAmount(-100)).toBe(false);
    expect(isValidPositiveAmount(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidPositiveAmount(1e20)).toBe(false);
  });

  it("sanitizes workspace slugs cleanly", () => {
    expect(sanitizeWorkspaceSlug("PT Nusarta Maju Jaya!")).toBe("pt-nusarta-maju-jaya");
    expect(sanitizeWorkspaceSlug("  Bisnis_A / Cabang 01 ")).toBe("bisnis-a-cabang-01");
  });

  it("assigns a deterministic clientIdempotencyKey to queued offline transactions", () => {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => {
        store.delete(key);
      },
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
    };
    Object.defineProperty(window, "localStorage", {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });

    clearOfflineQueue();
    const queued = enqueueOfflineTransaction({
      userId: "u-1",
      workspaceId: "550e8400-e29b-41d4-a716-446655440000",
      kind: "expense",
      accountId: "acc-1",
      amount: 45000,
      title: "Makan Siang",
      occurredAt: "2026-12-26T10:00:00Z",
    });
    expect(queued.clientIdempotencyKey).toMatch(/^offline-/);
    expect(queued.clientIdempotencyKey.length).toBeGreaterThanOrEqual(16);

    const loaded = loadOfflineQueue();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].clientIdempotencyKey).toBe(queued.clientIdempotencyKey);
    clearOfflineQueue();
  });
});
