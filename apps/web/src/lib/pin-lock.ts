const KEY_PREFIX = "nusarta.security.v1.";
const PIN_HASH_KEY = `${KEY_PREFIX}pin_hash`;
const PIN_SALT_KEY = `${KEY_PREFIX}pin_salt`;
const PIN_ITER_KEY = `${KEY_PREFIX}pin_iterations`;
const PIN_FAILS_KEY = `${KEY_PREFIX}pin_fails`;
const PIN_STRIKES_KEY = `${KEY_PREFIX}pin_strikes`;
const PIN_LOCK_UNTIL_KEY = `${KEY_PREFIX}pin_lock_until`;
const AUTO_LOCK_MIN_KEY = `${KEY_PREFIX}auto_lock_minutes`;
const LAST_ACTIVE_KEY = `${KEY_PREFIX}last_active`;
const BIO_CRED_KEY = `${KEY_PREFIX}bio_cred_id`;
const PIN_OWNER_KEY = `${KEY_PREFIX}pin_owner`;
const DEVICE_ID_KEY = "nusarta.device_id";

const MAX_ATTEMPTS = 5;
const LOCKOUT_LADDER_MS = [60_000, 180_000, 600_000, 1_800_000];
const LEGACY_PBKDF2_ITERATIONS = 100_000;
const PBKDF2_ITERATIONS = 210_000;

function safeStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export async function hashPin(
  pin: string,
  saltB64: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const saltBytes = base64ToBytes(saltB64);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

export function isPinConfigured(): boolean {
  const store = safeStorage();
  if (!store) return false;
  return Boolean(store.getItem(PIN_HASH_KEY) && store.getItem(PIN_SALT_KEY));
}

export async function setupPin(pin: string): Promise<void> {
  if (!isValidPinFormat(pin)) {
    throw new Error("PIN harus terdiri dari tepat 6 digit angka.");
  }
  const store = safeStorage();
  if (!store) throw new Error("Penyimpanan browser tidak tersedia.");
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const saltB64 = bytesToBase64(salt);
  const hashB64 = await hashPin(pin, saltB64, PBKDF2_ITERATIONS);
  store.setItem(PIN_SALT_KEY, saltB64);
  store.setItem(PIN_HASH_KEY, hashB64);
  store.setItem(PIN_ITER_KEY, String(PBKDF2_ITERATIONS));
  store.removeItem(PIN_FAILS_KEY);
  store.removeItem(PIN_STRIKES_KEY);
  store.removeItem(PIN_LOCK_UNTIL_KEY);
  touchActivity();
}

export function clearPinAndSecurity(): void {
  const store = safeStorage();
  if (!store) return;
  store.removeItem(PIN_HASH_KEY);
  store.removeItem(PIN_SALT_KEY);
  store.removeItem(PIN_ITER_KEY);
  store.removeItem(PIN_FAILS_KEY);
  store.removeItem(PIN_STRIKES_KEY);
  store.removeItem(PIN_LOCK_UNTIL_KEY);
  store.removeItem(BIO_CRED_KEY);
  store.removeItem(PIN_OWNER_KEY);
}

export function bindPinOwner(userId: string): void {
  const store = safeStorage();
  if (!store || !userId) return;
  const existing = store.getItem(PIN_OWNER_KEY);
  if (existing && existing !== userId) {
    clearPinAndSecurity();
  }
  store.setItem(PIN_OWNER_KEY, userId);
}

export function getLockoutRemainingSeconds(): number {
  const store = safeStorage();
  if (!store) return 0;
  const until = Number(store.getItem(PIN_LOCK_UNTIL_KEY) ?? "0");
  if (!Number.isFinite(until) || until <= Date.now()) return 0;
  return Math.ceil((until - Date.now()) / 1000);
}

export async function verifyPin(
  pin: string,
): Promise<{ ok: boolean; remainingAttempts: number; lockoutSeconds: number }> {
  const store = safeStorage();
  if (!store) return { ok: false, remainingAttempts: 0, lockoutSeconds: 0 };

  const lockSec = getLockoutRemainingSeconds();
  if (lockSec > 0) {
    return { ok: false, remainingAttempts: 0, lockoutSeconds: lockSec };
  }

  const salt = store.getItem(PIN_SALT_KEY);
  const expected = store.getItem(PIN_HASH_KEY);
  if (!salt || !expected) {
    return { ok: true, remainingAttempts: MAX_ATTEMPTS, lockoutSeconds: 0 };
  }

  if (!isValidPinFormat(pin)) {
    return {
      ok: false,
      remainingAttempts: Math.max(0, MAX_ATTEMPTS - Number(store.getItem(PIN_FAILS_KEY) ?? "0")),
      lockoutSeconds: 0,
    };
  }

  const storedIter = Number(store.getItem(PIN_ITER_KEY) ?? String(LEGACY_PBKDF2_ITERATIONS));
  const iterations =
    Number.isFinite(storedIter) && storedIter >= LEGACY_PBKDF2_ITERATIONS
      ? storedIter
      : LEGACY_PBKDF2_ITERATIONS;
  const candidate = await hashPin(pin, salt, iterations);
  if (constantTimeEqual(candidate, expected)) {
    store.removeItem(PIN_FAILS_KEY);
    store.removeItem(PIN_STRIKES_KEY);
    store.removeItem(PIN_LOCK_UNTIL_KEY);
    touchActivity();
    return { ok: true, remainingAttempts: MAX_ATTEMPTS, lockoutSeconds: 0 };
  }

  const fails = Number(store.getItem(PIN_FAILS_KEY) ?? "0") + 1;
  if (fails >= MAX_ATTEMPTS) {
    const strikes = Number(store.getItem(PIN_STRIKES_KEY) ?? "0");
    const lockoutMs = LOCKOUT_LADDER_MS[Math.min(strikes, LOCKOUT_LADDER_MS.length - 1)];
    store.setItem(PIN_FAILS_KEY, "0");
    store.setItem(PIN_STRIKES_KEY, String(strikes + 1));
    store.setItem(PIN_LOCK_UNTIL_KEY, String(Date.now() + lockoutMs));
    return { ok: false, remainingAttempts: 0, lockoutSeconds: Math.ceil(lockoutMs / 1000) };
  }

  store.setItem(PIN_FAILS_KEY, String(fails));
  return { ok: false, remainingAttempts: MAX_ATTEMPTS - fails, lockoutSeconds: 0 };
}

export function getAutoLockMinutes(): number {
  const store = safeStorage();
  const raw = Number(store?.getItem(AUTO_LOCK_MIN_KEY) ?? "5");
  return Number.isFinite(raw) && raw >= 0 ? raw : 5;
}

export function setAutoLockMinutes(minutes: number): void {
  const store = safeStorage();
  if (!store) return;
  store.setItem(AUTO_LOCK_MIN_KEY, String(Math.max(0, Math.round(minutes))));
}

export function touchActivity(): void {
  const store = safeStorage();
  if (!store) return;
  store.setItem(LAST_ACTIVE_KEY, String(Date.now()));
}

export function shouldAutoLock(): boolean {
  if (!isPinConfigured()) return false;
  const minutes = getAutoLockMinutes();
  if (minutes <= 0) return false;
  const store = safeStorage();
  const last = Number(store?.getItem(LAST_ACTIVE_KEY) ?? "0");
  if (!last) return true;
  return Date.now() - last > minutes * 60_000;
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function isBiometricEnabled(): boolean {
  const store = safeStorage();
  return Boolean(store?.getItem(BIO_CRED_KEY));
}

export async function enableBiometric(userId: string, email: string): Promise<void> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error("Perangkat atau browser ini belum mendukung biometrik WebAuthn.");
  }
  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const enc = new TextEncoder();

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "NUSARTA" },
      user: {
        id: enc.encode(userId).slice(0, 64),
        name: email,
        displayName: email,
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" },
        { alg: -257, type: "public-key" },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
      },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error("Pendaftaran biometrik dibatalkan.");
  }
  const store = safeStorage();
  store?.setItem(BIO_CRED_KEY, bytesToBase64(new Uint8Array(credential.rawId)));
}

export function disableBiometric(): void {
  safeStorage()?.removeItem(BIO_CRED_KEY);
}

export async function unlockWithBiometric(): Promise<boolean> {
  const store = safeStorage();
  const credB64 = store?.getItem(BIO_CRED_KEY);
  if (!credB64 || typeof window === "undefined" || !window.PublicKeyCredential) {
    return false;
  }
  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const credIdBytes = base64ToBytes(credB64);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: credIdBytes.buffer as ArrayBuffer,
          type: "public-key",
          transports: ["internal"],
        },
      ],
      userVerification: "required",
      timeout: 60_000,
    },
  });
  if (assertion) {
    touchActivity();
    return true;
  }
  return false;
}

export function getOrCreateWebDeviceId(): string {
  const store = safeStorage();
  const existing = store?.getItem(DEVICE_ID_KEY);
  if (existing && existing.length >= 16) return existing;
  const fresh =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  store?.setItem(DEVICE_ID_KEY, fresh);
  return fresh;
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Web Browser";
  const ua = navigator.userAgent;
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/")
      ? "Chrome"
      : ua.includes("Firefox/")
        ? "Firefox"
        : ua.includes("Safari/")
          ? "Safari"
          : "Browser";
  const os = ua.includes("Android")
    ? "Android"
    : ua.includes("iPhone") || ua.includes("iPad")
      ? "iOS"
      : ua.includes("Windows")
        ? "Windows"
        : ua.includes("Mac OS")
          ? "macOS"
          : "Linux";
  return `${browser} di ${os}`;
}
