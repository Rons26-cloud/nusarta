/**
 * NUSARTA Web Security Guards
 * - Edge exploit/scanner path & header filtering
 * - Progressive client-side brute-force throttling
 * - Weak/breached password checks
 * - CSV Formula Injection & control-char sanitization
 */

const BLOCKED_PATH_PATTERNS: RegExp[] = [
  /(?:^|\/)\.(?:env|git|svn|hg|aws|ssh|docker|htaccess|htpasswd|ds_store)(?:\/|$|\.)/i,
  /(?:^|\/)(?:wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|adminer|cgi-bin|actuator|server-status|_profiler|telescope|graphql|jenkins|vendor|id_rsa|docker-compose|package\.json)(?:\/|$)/i,
  /\.(?:php|asp|aspx|jsp|cgi|sql|bak|old|orig|swp|ini|conf|log|pem|key|crt|p12|jks|keystore|zip|tar|gz)$/i,
  /(?:\.\.|%2e%2e|%252e%252e|\\)/i,
];

const ALLOWED_WEB_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isAllowedWebMethod(method: string): boolean {
  return ALLOWED_WEB_METHODS.has(method.toUpperCase());
}

export function isBlockedProbePath(pathname: string): boolean {
  const normalized = pathname.trim();
  if (!normalized) return false;
  return BLOCKED_PATH_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isBlockedSecurityHeader(getHeader: (name: string) => string | null): boolean {
  // NUSARTA Web does not expose Next.js Server Actions; block RSC Server Action probes.
  if (getHeader("next-action")) return true;
  // Defense-in-depth against CVE-2025-29927 middleware subrequest spoofing.
  if (getHeader("x-middleware-subrequest")) return true;
  return false;
}

const ATTACK_QUERY_PATTERNS: RegExp[] = [
  /(?:union(?:\s+all)?\s+select|select\s+.+\s+from|drop\s+table|insert\s+into|waitfor\s+delay|benchmark\s*\(|pg_sleep\s*\(|sleep\s*\(\s*\d)/i,
  /(?:<script|javascript:|vbscript:|on(?:error|load|click|mouseover)\s*=|document\.cookie|window\.location)/i,
  /(?:\/etc\/passwd|\/etc\/shadow|cmd\.exe|powershell(?:\.exe)?\s+-|;?\s*cat\s+\/etc)/i,
  // Log4Shell/JNDI, SSTI, NoSQL injection, XXE, and Cloud Metadata SSRF
  /(?:\$\{\s*jndi:|<!\s*entity|<!\s*doctype|\{\{[^}]{1,40}\}\}|\$(?:ne|gt|gte|lt|lte|where|regex)\b)/i,
  /(?:169\.254\.169\.254|metadata\.google\.internal|file:\/\/|gopher:\/\/|dict:\/\/)/i,
];

const OFFENSIVE_SCANNER_UA =
  /\b(sqlmap|nikto|acunetix|nessus|masscan|zgrab|gobuster|dirbuster|wfuzz|hydra|nuclei|wpscan|havij|arachni|netsparker|appscan|feroxbuster|ffuf|burpsuite|owasp\s*zap)\b/i;

const WEAK_PINS = new Set([
  "000000",
  "111111",
  "222222",
  "333333",
  "444444",
  "555555",
  "666666",
  "777777",
  "888888",
  "999999",
  "123456",
  "654321",
  "012345",
  "543210",
  "987654",
  "112233",
  "121212",
  "123123",
  "102030",
]);

/**
 * Validates that a redirect target stays strictly inside NUSARTA (anti Open Redirect).
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = "/app"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\\\u0000-\u001F]/.test(trimmed) ||
    /^\/https?:/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Rejects trivially guessable 6-digit PINs (repeated digits or sequential runs).
 */
export function isWeakPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  if (WEAK_PINS.has(pin)) return true;
  let asc = true;
  let desc = true;
  for (let i = 1; i < pin.length; i++) {
    const prev = pin.charCodeAt(i - 1);
    const cur = pin.charCodeAt(i);
    if (cur !== prev + 1) asc = false;
    if (cur !== prev - 1) desc = false;
  }
  return asc || desc;
}

export function isBlockedAttackQuery(search: string): boolean {
  if (!search || search.length < 3) return false;
  let decoded = search;
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  const normalized = decoded.replace(/\+/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
  return ATTACK_QUERY_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isBlockedScannerUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return OFFENSIVE_SCANNER_UA.test(userAgent);
}

const FORMULA_INJECTION_PREFIX = /^[=+\-@\t\r]/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strips control characters and neutralizes spreadsheet formula injection
 * (e.g. `=CMD|...`, `+HYPERLINK(...)`, `@SUM(...)`) on imported text cells.
 */
export function sanitizeCsvCell(raw: string, maxLength = 200): string {
  const cleaned = raw.replace(CONTROL_CHARS, "").trim().slice(0, maxLength);
  if (!cleaned) return "";
  // Preserve negative numbers like "-50000" only if strictly numeric;
  // neutralize any formula-like string starting with =, +, -, @, tab, CR.
  if (FORMULA_INJECTION_PREFIX.test(cleaned) && !/^-\d+(?:[.,]\d+)*$/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

const COMMON_BREACHED_PASSWORDS = new Set([
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "000000",
  "111111",
  "654321",
  "password",
  "password1",
  "password123",
  "qwerty",
  "qwerty123",
  "abc123",
  "admin123",
  "letmein",
  "welcome",
  "iloveyou",
  "rahasia",
  "rahasia123",
  "indonesia",
  "nusarta",
  "nusarta123",
]);

export type PasswordStrength = "weak" | "medium" | "strong";

export function evaluatePasswordSecurity(password: string): {
  ok: boolean;
  strength: PasswordStrength;
  reason: string | null;
} {
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    return {
      ok: false,
      strength: "weak",
      reason: "Gunakan kata sandi minimal 8 karakter dengan kombinasi huruf dan angka.",
    };
  }
  if (COMMON_BREACHED_PASSWORDS.has(trimmed.toLowerCase())) {
    return {
      ok: false,
      strength: "weak",
      reason: "Kata sandi ini terlalu umum dan mudah ditebak. Gunakan kombinasi yang lebih unik.",
    };
  }
  const hasLower = /[a-z]/.test(trimmed);
  const hasUpper = /[A-Z]/.test(trimmed);
  const hasDigit = /\d/.test(trimmed);
  const hasSymbol = /[^A-Za-z0-9]/.test(trimmed);
  const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (!hasDigit || (!hasLower && !hasUpper)) {
    return {
      ok: false,
      strength: "weak",
      reason: "Kata sandi wajib mengandung minimal kombinasi huruf dan angka.",
    };
  }
  if (trimmed.length >= 12 && variety >= 3) {
    return { ok: true, strength: "strong", reason: null };
  }
  if (trimmed.length >= 10 && variety >= 3) {
    return { ok: true, strength: "strong", reason: null };
  }
  return { ok: true, strength: "medium", reason: null };
}

// Progressive login brute-force throttling (client-side defense-in-depth alongside Supabase rate limits)
const LOGIN_FAILS_KEY = "nusarta.security.v1.login_fails";
const LOGIN_STRIKES_KEY = "nusarta.security.v1.login_strikes";
const LOGIN_LOCK_UNTIL_KEY = "nusarta.security.v1.login_lock_until";
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_LADDER_SECONDS = [30, 60, 180, 300];

function browserStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function getLoginLockoutRemainingSeconds(nowMs = Date.now()): number {
  const store = browserStorage();
  if (!store) return 0;
  const until = Number(store.getItem(LOGIN_LOCK_UNTIL_KEY) ?? "0");
  if (!Number.isFinite(until) || until <= nowMs) return 0;
  return Math.ceil((until - nowMs) / 1000);
}

export function recordFailedLoginAttempt(nowMs = Date.now()): {
  remainingAttempts: number;
  lockoutSeconds: number;
} {
  const store = browserStorage();
  if (!store) return { remainingAttempts: MAX_LOGIN_ATTEMPTS, lockoutSeconds: 0 };
  const fails = Number(store.getItem(LOGIN_FAILS_KEY) ?? "0") + 1;
  if (fails >= MAX_LOGIN_ATTEMPTS) {
    const strikes = Number(store.getItem(LOGIN_STRIKES_KEY) ?? "0");
    const durationSec =
      LOCKOUT_LADDER_SECONDS[Math.min(strikes, LOCKOUT_LADDER_SECONDS.length - 1)];
    store.setItem(LOGIN_FAILS_KEY, "0");
    store.setItem(LOGIN_STRIKES_KEY, String(strikes + 1));
    store.setItem(LOGIN_LOCK_UNTIL_KEY, String(nowMs + durationSec * 1000));
    return { remainingAttempts: 0, lockoutSeconds: durationSec };
  }
  store.setItem(LOGIN_FAILS_KEY, String(fails));
  return { remainingAttempts: MAX_LOGIN_ATTEMPTS - fails, lockoutSeconds: 0 };
}

export function clearFailedLoginAttempts(): void {
  const store = browserStorage();
  if (!store) return;
  store.removeItem(LOGIN_FAILS_KEY);
  store.removeItem(LOGIN_STRIKES_KEY);
  store.removeItem(LOGIN_LOCK_UNTIL_KEY);
}

// ============================================================================
// Enterprise Edge Sliding-Window Rate Limiter (bounded memory for Workers)
// ============================================================================
const RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_BUCKETS = 2000;

export function checkEdgeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now(),
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  if (RATE_BUCKETS.size > MAX_RATE_BUCKETS) {
    for (const [k, entry] of RATE_BUCKETS.entries()) {
      if (entry.resetAt <= nowMs) RATE_BUCKETS.delete(k);
    }
    if (RATE_BUCKETS.size > MAX_RATE_BUCKETS) {
      RATE_BUCKETS.clear();
    }
  }

  const current = RATE_BUCKETS.get(key);
  if (!current || current.resetAt <= nowMs) {
    RATE_BUCKETS.set(key, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  current.count += 1;
  if (current.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - nowMs) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: 0,
  };
}

export function resetEdgeRateLimitForTest(): void {
  RATE_BUCKETS.clear();
}

/**
 * Flags impossible travel if an account signs in from a different country
 * within less than 2 hours of its previous verified device activity.
 */
export function isImpossibleTravel(
  previousCountry: string | null | undefined,
  previousSeenIso: string | null | undefined,
  currentCountry: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  const prev = previousCountry?.trim().toLowerCase();
  const cur = currentCountry?.trim().toLowerCase();
  if (!prev || !cur || prev === cur) return false;
  if (!previousSeenIso) return false;
  const prevMs = Date.parse(previousSeenIso);
  if (!Number.isFinite(prevMs)) return false;
  const diffMs = Math.abs(nowMs - prevMs);
  return diffMs < 2 * 60 * 60 * 1000;
}
