/**
 * Canonical Domain & Host-Aware 301 Permanent Redirect Helper for NUSARTA.
 *
 * Ensures all legacy hostnames (`nusarta.nusarta-official.workers.dev`),
 * `www.nusarta.com` (HTTP/HTTPS), and plain `http://nusarta.com` permanently
 * redirect (HTTP 301) to `https://nusarta.com` while preserving exact
 * `pathname` and `search` query parameters, with strict anti-loop protection.
 */

export const CANONICAL_ORIGIN = "https://nusarta.com";
export const CANONICAL_HOST = "nusarta.com";

export const LEGACY_REDIRECT_HOSTS = new Set<string>([
  "nusarta.nusarta-official.workers.dev",
  "www.nusarta.com",
]);

function normalizeHostname(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  // Strip IPv6 brackets or :port suffix safely
  const withoutPort = trimmed.startsWith("[")
    ? trimmed
    : trimmed.replace(/:\d+$/, "");
  return withoutPort.replace(/\.$/, "");
}

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1" ||
    hostname.endsWith(".local")
  );
}

/**
 * Returns the full `https://nusarta.com/...` 301 redirect destination if the
 * incoming request hits a legacy hostname, `www.nusarta.com`, or insecure HTTP
 * on `nusarta.com`. Returns `null` if the request is already canonical HTTPS
 * or runs on a local development host (guaranteeing zero redirect loops).
 */
export function resolveCanonicalRedirect(
  requestUrl: string,
  headers?: {
    host?: string | null;
    forwardedProto?: string | null;
  },
): string | null {
  let oldUrl: URL;
  try {
    oldUrl = new URL(requestUrl);
  } catch {
    return null;
  }

  const hostname =
    normalizeHostname(headers?.host) || normalizeHostname(oldUrl.hostname);
  if (!hostname || isLocalHostname(hostname)) {
    return null;
  }

  const forwardedProto = headers?.forwardedProto
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : oldUrl.protocol.replace(":", "").toLowerCase();

  const shouldRedirect =
    LEGACY_REDIRECT_HOSTS.has(hostname) ||
    (hostname === CANONICAL_HOST && protocol === "http");

  if (!shouldRedirect) {
    return null;
  }

  const newUrl = new URL(CANONICAL_ORIGIN);
  // Pertahankan path halaman lama
  newUrl.pathname = oldUrl.pathname;
  // Pertahankan parameter URL
  newUrl.search = oldUrl.search;

  // Anti-loop safeguard: never redirect if already targeting identical canonical HTTPS URL
  if (
    hostname === CANONICAL_HOST &&
    protocol === "https" &&
    newUrl.pathname === oldUrl.pathname &&
    newUrl.search === oldUrl.search
  ) {
    return null;
  }

  return newUrl.toString();
}
