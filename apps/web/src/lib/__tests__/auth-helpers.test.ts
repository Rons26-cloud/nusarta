import { describe, expect, it } from "vitest";
import {
  isDuplicateSignupResult,
  isEmailNotConfirmedError,
  isUserNotFoundError,
  normalizeEmail,
  parseRecoveryUrlState,
  translateAuthError,
} from "@/components/auth/AuthShell";

describe("unified auth logic helpers", () => {
  it("normalizes emails consistently across web and mobile", () => {
    expect(normalizeEmail("  User.Name@Example.COM  ")).toBe("user.name@example.com");
  });

  it("detects obfuscated duplicate signup when Supabase returns empty identities", () => {
    expect(isDuplicateSignupResult({ identities: [] })).toBe(true);
    expect(isDuplicateSignupResult({ identities: [{ id: "1" }] })).toBe(false);
    expect(isDuplicateSignupResult(null)).toBe(false);
  });

  it("detects unconfirmed email and user_not_found errors safely", () => {
    expect(isEmailNotConfirmedError({ code: "email_not_confirmed" })).toBe(true);
    expect(isEmailNotConfirmedError({ message: "Email not confirmed" })).toBe(true);
    expect(isEmailNotConfirmedError({ code: "invalid_credentials" })).toBe(false);
    expect(isUserNotFoundError({ code: "user_not_found" })).toBe(true);
    expect(isUserNotFoundError({ message: "User not found" })).toBe(true);
    expect(isUserNotFoundError({ code: "invalid_credentials" })).toBe(false);
  });

  it("parses PKCE, token_hash, hash, and expired recovery URL states", () => {
    expect(parseRecoveryUrlState("?code=abc123", "")).toMatchObject({
      code: "abc123",
      hasRecoveryToken: true,
      errorCode: null,
    });
    expect(
      parseRecoveryUrlState("?token_hash=tok99&type=recovery", ""),
    ).toMatchObject({
      tokenHash: "tok99",
      type: "recovery",
      hasRecoveryToken: true,
    });
    expect(
      parseRecoveryUrlState(
        "",
        "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
      ),
    ).toMatchObject({
      errorCode: "otp_expired",
      errorDescription: "Email link is invalid or has expired",
    });
    expect(parseRecoveryUrlState("", "")).toMatchObject({
      hasRecoveryToken: false,
      errorCode: null,
    });
  });

  it("translates Supabase auth error codes cleanly to Indonesian", () => {
    expect(translateAuthError({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "Email atau kata sandi salah.",
    );
    expect(translateAuthError({ code: "user_already_exists" })).toBe(
      "Email ini sudah terdaftar. Silakan masuk dengan akunmu.",
    );
    expect(translateAuthError({ code: "same_password" })).toContain("berbeda");
    expect(translateAuthError({ message: "Auth session missing!" })).toContain("kedaluwarsa");
    expect(translateAuthError({ code: "otp_expired" })).toContain("kedaluwarsa");
    expect(translateAuthError({ status: 429, message: "rate limit" })).toContain("Terlalu banyak");
    expect(translateAuthError({ status: 401, message: "unauthorized" })).toContain("Konfigurasi layanan akun");
    expect(translateAuthError({ message: "JWT issued at future" })).toContain("Tanggal & Waktu Otomatis");
    expect(translateAuthError({ message: "Unsupported provider: provider is not enabled" })).toContain(
      "Login Google belum diaktifkan",
    );
  });
});
