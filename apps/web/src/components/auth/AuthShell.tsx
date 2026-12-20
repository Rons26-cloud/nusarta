"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Globe,
  Leaf,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  WORLD_LANGUAGES,
  loadSavedGlobalLocale,
  setActiveGlobalLocale,
  type AppLanguageCode,
} from "@/lib/global-locale";
import { AutoTranslateBoundary } from "@/components/webapp/AutoTranslateBoundary";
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

  if (
    lower.includes("jwt issued at future") ||
    lower.includes("issued in the future") ||
    lower.includes("token used before issued") ||
    lower.includes("clock skew")
  ) {
    return "Jam perangkat kamu tidak sinkron dengan waktu server (JWT issued at future). Aktifkan Tanggal & Waktu Otomatis (Sync now) di HP/Laptop, lalu coba lagi.";
  }
  if (lower.includes("provider is not enabled") || lower.includes("unsupported provider")) {
    return "Login Google belum diaktifkan di Supabase Dashboard (Authentication → Providers → Google).";
  }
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

export const AUTH_INPUT_CLASS =
  "w-full rounded-xl border border-[#D4DDD8] bg-white px-4 py-3 text-sm text-[#0E241D] placeholder:text-[#869991] outline-none transition-colors focus:border-[#0B6E4F] focus:ring-2 focus:ring-[#0B6E4F]/15";

export const AUTH_PRIMARY_BTN_CLASS =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#06523C] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#06523C]/20 transition-colors hover:bg-[#086A4D] disabled:cursor-not-allowed disabled:opacity-50";

export function AuthShell({
  title,
  titleAccent,
  subtitle,
  children,
  footer,
  trustVariant = "login",
}: {
  title: string;
  titleAccent?: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  trustVariant?: "login" | "register" | "otp";
}) {
  const configured = isSupabaseConfigured();
  const [language, setLanguage] = useState<AppLanguageCode>("id");
  const [currency, setCurrency] = useState("IDR");

  useEffect(() => {
    const saved = loadSavedGlobalLocale();
    setLanguage(saved.language);
    setCurrency(saved.currency);
    setActiveGlobalLocale(saved);
  }, []);

  function handleLanguageChange(nextLang: AppLanguageCode) {
    const updated = setActiveGlobalLocale({ language: nextLang });
    setLanguage(updated.language);
  }

  return (
    <AutoTranslateBoundary language={language} currency={currency}>
    <div className="nusarta-app-shell relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-clip bg-[#FAF8F2] p-0 sm:bg-gradient-to-br sm:from-[#031D16] sm:via-[#063B2F] sm:to-[#04241B] sm:px-6 sm:py-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 hidden h-72 w-72 rounded-full bg-nusa-gold/15 blur-3xl sm:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 hidden h-80 w-80 rounded-full bg-nusa-bright/20 blur-3xl sm:block"
      />

      <div className="relative mx-auto hidden w-full max-w-6xl items-center justify-between sm:flex">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[#CFE0D7] transition-colors hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-[#E5F2EB]">
            <Globe className="h-3.5 w-3.5 text-nusa-goldlight" aria-hidden="true" />
            <select
              aria-label="Bahasa"
              data-no-translate="true"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as AppLanguageCode)}
              className="bg-transparent text-xs font-semibold text-white outline-none"
            >
              {WORLD_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#04241B] text-white">
                  {l.code.toUpperCase()} — {l.nativeName}
                </option>
              ))}
            </select>
          </label>
          <Link href="/download" className="text-sm font-semibold text-nusa-goldlight hover:underline">
            Download APK Android
          </Link>
        </div>
      </div>

      <main className="relative mx-auto flex w-full flex-1 flex-col sm:my-5 sm:max-w-[430px] sm:flex-none">
        <div className="flex flex-1 flex-col overflow-hidden bg-[#FAF8F2] text-[#0E241D] sm:flex-none sm:rounded-[2rem] sm:border sm:border-[#D4DDD8]/25 sm:shadow-2xl sm:shadow-black/45">
          {/* Top Emerald Brand Header — matches Android APK exactly */}
          <div className="nusarta-safe-top relative bg-gradient-to-b from-[#032018] via-[#064534] to-[#0B5D45] px-6 pb-11 pt-5 text-center text-white">
            <div className="flex items-center justify-between text-xs text-white/85">
              <Link
                href="/"
                aria-label="Kembali"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <span className="font-display text-xs font-extrabold tracking-[0.22em] text-white/90">
                NUSARTA
              </span>
              <span className="w-8" aria-hidden="true" />
            </div>

            <div className="mx-auto mt-2 flex flex-col items-center">
              <div className="relative h-16 w-16 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
                <Image
                  src="/nusarta02.webp"
                  alt="Logo resmi NUSARTA"
                  fill
                  className="object-contain"
                  sizes="64px"
                  priority
                />
              </div>
              <p className="mt-1.5 font-display text-xl font-black tracking-[0.18em] text-white">
                NUSARTA
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#F1D58B]">
                Keuanganmu, Dalam Kendalimu.
              </p>
            </div>

            {/* Signature curved golden-cream wave matching APK */}
            <svg
              aria-hidden="true"
              viewBox="0 0 430 48"
              preserveAspectRatio="none"
              className="pointer-events-none absolute -bottom-px left-0 h-10 w-full"
            >
              <path
                d="M0,18 C110,48 310,4 430,26 L430,48 L0,48 Z"
                fill="#D4A63F"
                fillOpacity="0.65"
              />
              <path
                d="M0,26 C120,52 300,10 430,32 L430,48 L0,48 Z"
                fill="#FAF8F2"
              />
            </svg>
          </div>

          {/* Warm-Ivory APK Form Body */}
          <div className="px-6 pb-6 pt-3 sm:px-7">
            <div className="text-center">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2B22]">
                {title}
                {titleAccent && (
                  <>
                    {" "}
                    <span className="text-[#0B6E4F]">{titleAccent}</span>
                  </>
                )}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#526A61] sm:text-sm">
                {subtitle}
              </p>
            </div>

            {!configured && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-amber-400/60 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                  Kunci Supabase publik belum dikonfigurasi
                </p>
                <p className="mt-1 text-amber-900">
                  Setel <code className="rounded bg-amber-200/60 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                  untuk <code className="rounded bg-amber-200/60 px-1 py-0.5">{getSupabaseUrl()}</code>.
                </p>
              </div>
            )}

            <div className="mt-5">{children}</div>

            {footer && (
              <div className="mt-5 text-center text-sm text-[#526A61]">{footer}</div>
            )}

            {/* Trust badges matching APK bottom strip */}
            {trustVariant === "register" ? (
              <p className="mt-5 flex items-center justify-center gap-1.5 text-xs font-medium text-[#526A61]">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-[#0B6E4F]" />
                Data kamu aman dan terenkripsi
              </p>
            ) : trustVariant === "otp" ? (
              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#E4EAE6] pt-4 text-center">
                <div className="flex flex-col items-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-bold text-[#0E241D]">Aman</span>
                  <span className="text-[10px] text-[#5F756C]">Data terlindungi</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <Zap className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-bold text-[#0E241D]">Mudah</span>
                  <span className="text-[10px] text-[#5F756C]">Proses cepat</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <Leaf className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-bold text-[#0E241D]">Terpercaya</span>
                  <span className="text-[10px] text-[#5F756C]">Untuk masa depanmu</span>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#E4EAE6] pt-4 text-center">
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-[#3E564E]">
                    Aman
                    <br />
                    Terenkripsi
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <BarChart3 className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-[#3E564E]">
                    Mudah
                    <br />
                    Dipantau
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
                    <Leaf className="h-4 w-4" />
                  </span>
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-[#3E564E]">
                    Untuk Masa
                    <br />
                    Depanmu
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative text-center text-xs text-[#8AA598]">
        © {new Date().getFullYear()} NUSARTA · 1 Akun Tersinkronisasi Web-APK &amp; Android.
      </footer>
    </div>
    </AutoTranslateBoundary>
  );
}
