"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import { getSupabaseUrl, isSupabaseConfigured } from "@/lib/supabase";

export interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isDuplicateSignupResult(user: { identities?: unknown[] | null } | null | undefined): boolean {
  return Boolean(user && Array.isArray(user.identities) && user.identities.length === 0);
}

export function isEmailNotConfirmedError(err: AuthErrorLike | string): boolean {
  const msg = (typeof err === "string" ? err : err.message ?? "").toLowerCase();
  const code = (typeof err === "string" ? "" : err.code ?? "").toLowerCase();
  return code === "email_not_confirmed" || msg.includes("email not confirmed");
}

export function isUserNotFoundError(err: AuthErrorLike | string): boolean {
  const msg = (typeof err === "string" ? err : err.message ?? "").toLowerCase();
  const code = (typeof err === "string" ? "" : err.code ?? "").toLowerCase();
  return code === "user_not_found" || msg.includes("user not found");
}

export interface RecoveryUrlState {
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  hasRecoveryToken: boolean;
}

export function parseRecoveryUrlState(search: string, hash: string): RecoveryUrlState {
  const queryParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashClean = hash.startsWith("#") ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(hashClean);

  const code = queryParams.get("code");
  const tokenHash = queryParams.get("token_hash") || hashParams.get("token_hash");
  const type = queryParams.get("type") || hashParams.get("type");
  const errorCode =
    queryParams.get("error_code") ||
    hashParams.get("error_code") ||
    queryParams.get("error") ||
    hashParams.get("error");
  const errorDescription =
    queryParams.get("error_description") || hashParams.get("error_description");
  const hasRecoveryToken = Boolean(
    code ||
      tokenHash ||
      hashParams.get("access_token") ||
      type === "recovery" ||
      queryParams.get("verified") === "1",
  );

  return {
    code,
    tokenHash,
    type,
    errorCode,
    errorDescription,
    hasRecoveryToken,
  };
}

export function translateAuthError(err: AuthErrorLike | string): string {
  const message = typeof err === "string" ? err : err.message ?? "";
  const code = (typeof err === "string" ? "" : err.code ?? "").toLowerCase();
  const status = typeof err === "string" ? undefined : err.status;
  const lower = message.toLowerCase();

  if (status === 401 && !lower.includes("invalid login")) {
    return "Konfigurasi layanan akun tidak cocok. Muat ulang halaman atau hubungi dukungan.";
  }
  if (code === "invalid_credentials" || lower.includes("invalid login credentials")) {
    return "Email atau kata sandi salah.";
  }
  if (code === "email_not_confirmed" || lower.includes("email not confirmed")) {
    return "Email belum diverifikasi. Masukkan kode OTP 6 digit atau buka tautan di email kamu.";
  }
  if (
    code === "user_already_exists" ||
    lower.includes("already registered") ||
    lower.includes("already exists")
  ) {
    return "Email ini sudah terdaftar. Silakan masuk dengan akunmu.";
  }
  if (code === "email_address_invalid" || lower.includes("invalid email")) {
    return "Alamat email tidak valid. Periksa kembali penulisan email kamu.";
  }
  if (code === "weak_password" || lower.includes("password should be at least")) {
    return "Kata sandi minimal 6 karakter.";
  }
  if (
    code === "same_password" ||
    lower.includes("different from the old password") ||
    lower.includes("same password")
  ) {
    return "Gunakan kata sandi baru yang berbeda dari kata sandi sebelumnya.";
  }
  if (
    code === "session_missing" ||
    lower.includes("auth session missing") ||
    lower.includes("session missing")
  ) {
    return "Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa. Silakan minta kode/tautan baru.";
  }
  if (code === "otp_expired" || lower.includes("expired") || lower.includes("token has expired")) {
    return "Kode atau tautan verifikasi sudah kedaluwarsa. Minta kode/tautan baru untuk melanjutkan.";
  }
  if (lower.includes("invalid otp") || lower.includes("token is invalid") || code === "otp_disabled") {
    return "Kode verifikasi tidak cocok. Periksa kembali 6 digit kode dari email kamu.";
  }
  if (
    code === "over_email_send_rate_limit" ||
    status === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet kamu.";
  }
  return message || "Autentikasi belum berhasil. Silakan coba lagi.";
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const configured = isSupabaseConfigured();

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#05291E] px-4 py-8 text-nusa-offwhite sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-nusa-gold/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-nusa-bright/20 blur-3xl"
      />

      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[#CFE0D7] transition-colors hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
        <Link href="/download" className="text-sm font-medium text-nusa-goldlight hover:underline">
          Download Android / Web-APK
        </Link>
      </div>

      <main className="relative mx-auto my-8 w-full max-w-md">
        <div className="rounded-3xl border border-white/15 bg-[#07261C]/90 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl bg-white/10 p-1.5">
              <Image
                src="/nusarta02.webp"
                alt="Logo NUSARTA"
                fill
                className="object-contain p-1"
                sizes="44px"
                priority
              />
            </div>
            <div>
              <p className="font-display text-lg font-black tracking-tight text-white">
                NUS<span className="text-nusa-goldlight">A</span>RT
                <span className="text-nusa-goldlight">A</span>
              </p>
              <p className="text-xs text-[#9EB8AC]">1 Akun · Web-APK &amp; Android</p>
            </div>
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#B7CBBF]">{subtitle}</p>

          {!configured && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100"
            >
              <p className="flex items-center gap-2 font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Kunci Supabase publik belum dikonfigurasi
              </p>
              <p className="mt-1.5 text-amber-100/90">
                Setel environment variable <code className="rounded bg-black/30 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                (untuk <code className="rounded bg-black/30 px-1 py-0.5">{getSupabaseUrl()}</code>) di Cloudflare Workers /{" "}
                <code className="rounded bg-black/30 px-1 py-0.5">.env.local</code> lalu rebuild agar autentikasi &amp; database aktif.
              </p>
            </div>
          )}

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-white/10 pt-5 text-center text-sm text-[#B7CBBF]">
              {footer}
            </div>
          )}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-[#9EB8AC]">
          <ShieldCheck aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
          Dilindungi Supabase Auth &amp; Row Level Security (RLS)
        </p>
      </main>

      <footer className="relative text-center text-xs text-[#8AA598]">
        © {new Date().getFullYear()} NUSARTA · 1 Server &amp; 1 Akun Lintas Perangkat.
      </footer>
    </div>
  );
}
