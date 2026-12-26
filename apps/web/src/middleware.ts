import { NextResponse, type NextRequest } from "next/server";
import { resolveCanonicalRedirect } from "@/lib/domain-redirect";
import {
  checkEdgeRateLimit,
  isAllowedHttpMethodForPath,
  isBlockedAttackQuery,
  isBlockedProbePath,
  isBlockedScannerUserAgent,
  isBlockedSecurityHeader,
} from "@/lib/security-guard";

const SENSITIVE_NO_INDEX_PREFIXES = [
  "/api",
  "/app",
  "/auth",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

const MAX_QUERY_LENGTH = 2048;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Block non-standard / write HTTP methods on web pages; permit REST verbs only on /api/v1/*.
  if (!isAllowedHttpMethodForPath(request.method, pathname)) {
    const allow =
      pathname === "/api/v1" || pathname.startsWith("/api/v1/")
        ? "GET, HEAD, OPTIONS, POST, PUT, PATCH, DELETE"
        : "GET, HEAD, OPTIONS";
    return new NextResponse("Method Not Allowed", {
      status: 405,
      headers: { Allow: allow },
    });
  }

  // 2. Reject RSC Server Action probes and middleware-subrequest spoofing headers.
  if (isBlockedSecurityHeader((name) => request.headers.get(name))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // 2a. Reject oversized query strings & raw CRLF/null-byte URL smuggling before any redirect.
  if (/[\r\n\u0000]/.test(request.url)) {
    return new NextResponse("Bad Request", { status: 400 });
  }
  if (search.length > MAX_QUERY_LENGTH) {
    return new NextResponse("URI Too Long", { status: 414 });
  }

  // 2b. Host-aware 301 Permanent Redirect to canonical https://nusarta.com
  // Preserves pathname & query string; never redirects https://nusarta.com or localhost.
  const canonicalRedirect = resolveCanonicalRedirect(request.url, {
    host: request.headers.get("host"),
    forwardedProto: request.headers.get("x-forwarded-proto"),
  });
  if (canonicalRedirect) {
    return NextResponse.redirect(canonicalRedirect, {
      status: 301,
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  // 3. Block known offensive vulnerability scanners & automated exploit tools.
  if (isBlockedScannerUserAgent(request.headers.get("user-agent"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // 4. Block SQLi / XSS / JNDI / SSTI / NoSQL / SSRF / command-injection payloads in query parameters.
  if (isBlockedAttackQuery(search)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 5b. Block external Open Redirect probes on auth/redirect query parameters.
  const nextTarget =
    request.nextUrl.searchParams.get("next") ??
    request.nextUrl.searchParams.get("redirect") ??
    request.nextUrl.searchParams.get("redirect_to");
  if (
    nextTarget &&
    (/^(?:https?:|\/\/|\/\\)/i.test(nextTarget.trim()) || nextTarget.includes("\\"))
  ) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 6. Instantly reject automated exploit scanner probes (.env, .git, wp-login, *.php, ..).
  if (isBlockedProbePath(pathname)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 6b. Enterprise Edge Rate-Limiting per client IP (stricter on auth & API routes).
  const rawIp =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const isSensitiveRoute =
    pathname.startsWith("/api/") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";
  const rateLimit = checkEdgeRateLimit(
    `${isSensitiveRoute ? "auth" : "web"}:${rawIp}`,
    isSensitiveRoute ? 45 : 180,
    60_000,
  );
  if (!rateLimit.allowed) {
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: {
        "Retry-After": String(rateLimit.retryAfterSeconds),
        "X-RateLimit-Remaining": "0",
        "Cache-Control": "no-store",
      },
    });
  }

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Remaining", String(rateLimit.remaining));

  // 7. Attach per-request forensic trace ID for banking-grade audit correlation.
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    response.headers.set("X-Request-Id", crypto.randomUUID());
  }

  // 8. Prevent search indexing and proxy caching of auth/app pages.
  if (
    SENSITIVE_NO_INDEX_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
    response.headers.set("Pragma", "no-cache");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico).*)",
  ],
};
