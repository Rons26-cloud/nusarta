"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";
import {
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BTN_CLASS,
  AuthShell,
  isEmailNotConfirmedError,
  normalizeEmail,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { ensureUserBootstrap, registerCurrentWebDevice } from "@/lib/finance-api";
import {
  clearFailedLoginAttempts,
  getLoginLockoutRemainingSeconds,
  recordFailedLoginAttempt,
} from "@/lib/security-guard";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [activeSessionEmail, setActiveSessionEmail] = useState<string | null>(null);
  const [signingOutActive, setSigningOutActive] = useState(false);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    setLockSeconds(getLoginLockoutRemainingSeconds());
  }, []);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      const rem = getLoginLockoutRemainingSeconds();
      setLockSeconds(rem);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if (params.get("type") === "recovery" || hash.includes("type=recovery")) {
        router.replace(`/reset-password${window.location.search}${hash}`);
        return;
      }
      if (params.get("reset") === "success") {
        setInfoMessage(
          "Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi barumu.",
        );
        window.history.replaceState({}, document.title, "/login");
      }
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted || !data.session) return;
      const { data: userRes, error: userErr } = await supabase.auth.getUser();
      if (!mounted) return;
      if (userErr || !userRes.user) {
        // Purge stale/expired/revoked local session so login works cleanly.
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {
          /* ignore */
        }
        return;
      }
      setActiveSessionEmail(userRes.user.email ?? "Akun NUSARTA");
    });
    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleSignOutActiveSession() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setSigningOutActive(true);
    try {
      await supabase.auth.signOut();
      try {
        window.sessionStorage.removeItem("nusarta_workspace_booted_v1");
      } catch {
        /* ignore */
      }
      setActiveSessionEmail(null);
      setInfoMessage("Sesi sebelumnya telah keluar. Silakan masuk dengan akun yang diinginkan.");
    } finally {
      setSigningOutActive(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setNeedsVerification(false);

    const remLock = getLoginLockoutRemainingSeconds();
    if (remLock > 0) {
      setLockSeconds(remLock);
      setError(`Terlalu banyak percobaan login gagal. Coba lagi dalam ${remLock} detik.`);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Layanan akun sedang tidak tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }

    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || password.length < 6) {
      setError("Masukkan email yang valid dan kata sandi minimal 6 karakter.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInError) {
        if (isEmailNotConfirmedError(signInError)) {
          setError(translateAuthError(signInError));
          setNeedsVerification(true);
          return;
        }
        const attempt = recordFailedLoginAttempt();
        if (attempt.lockoutSeconds > 0) {
          setLockSeconds(attempt.lockoutSeconds);
          setError(
            `Terlalu banyak percobaan login gagal. Akses ditunda ${attempt.lockoutSeconds} detik untuk keamanan akunmu.`,
          );
        } else {
          setError(
            `${translateAuthError(signInError)} (Sisa percobaan sebelum jeda keamanan: ${attempt.remainingAttempts})`,
          );
        }
        return;
      }
      if (!data.session || !data.user) {
        setError("Sesi login belum tersedia. Silakan coba lagi.");
        return;
      }
      clearFailedLoginAttempts();
      try {
        await Promise.race([
          Promise.allSettled([
            ensureUserBootstrap(supabase, data.user),
            registerCurrentWebDevice(supabase, data.user.id, "login"),
          ]),
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);
      } catch {
        // Non-blocking: WorkspaceContext will complete bootstrap on /app.
      }
      window.location.assign("/app");
    } catch (err) {
      setError(
        err instanceof Error
          ? translateAuthError(err)
          : "Tidak dapat terhubung ke server. Periksa koneksi internet kamu.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    setError(null);
    setInfoMessage(null);
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setResending(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: normalizeEmail(email),
      });
      if (resendErr) {
        setError(translateAuthError(resendErr));
        return;
      }
      setInfoMessage("Email & kode verifikasi baru telah dikirim. Cek kotak masuk atau spam.");
    } catch {
      setError("Gagal mengirim ulang verifikasi. Coba lagi sebentar.");
    } finally {
      setResending(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const token = otpCode.replace(/\D/g, "");
    if (token.length !== 6) {
      setError("Masukkan tepat 6 digit kode verifikasi.");
      return;
    }
    setVerifyingOtp(true);
    try {
      const cleanEmail = normalizeEmail(email);
      let res = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token,
        type: "signup",
      });
      if (res.error) {
        res = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token,
          type: "email",
        });
      }
      if (res.error) {
        setError(translateAuthError(res.error));
        return;
      }
      if (res.data.user) {
        try {
          await ensureUserBootstrap(supabase, res.data.user);
        } catch {
          // Best-effort bootstrap
        }
      }
      window.location.assign("/app");
    } catch {
      setError("Verifikasi kode gagal. Periksa koneksi internet kamu.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  const inputClass = AUTH_INPUT_CLASS;

  return (
    <AuthShell
      title="Selamat Datang"
      titleAccent="Kembali"
      subtitle="Masuk untuk melanjutkan mengelola keuanganmu."
      trustVariant="login"
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-[#0B6E4F] hover:underline">
            Daftar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {activeSessionEmail && (
          <div className="rounded-2xl border border-[#A7DFC3] bg-[#ECFDF5] p-3.5 text-xs text-[#064E3B]">
            <p className="font-semibold">
              Kamu masih masuk sebagai{" "}
              <span className="font-bold" data-no-translate="true">
                {activeSessionEmail}
              </span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href="/app"
                className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl bg-[#06523C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#086A4D]"
              >
                Lanjut ke Dashboard
              </a>
              <button
                type="button"
                disabled={signingOutActive}
                onClick={() => void handleSignOutActiveSession()}
                className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[#06523C]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#06523C] hover:bg-[#F3F7F5] disabled:opacity-50"
              >
                {signingOutActive ? "Keluar..." : "Ganti Akun"}
              </button>
            </div>
          </div>
        )}
        <div>
          <label htmlFor="login-email" className="sr-only">
            Email
          </label>
          <div className="relative">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
            />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className={`${inputClass} pl-10 ${error ? "border-[#D9383A] focus:border-[#D9383A]" : ""}`}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#6E837A]">Masukkan email kamu</p>
        </div>

        <div>
          <label htmlFor="login-password" className="sr-only">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
            />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata Sandi"
              className={`${inputClass} pl-10 pr-11 ${error ? "border-[#D9383A] focus:border-[#D9383A]" : ""}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#5E746B] hover:text-[#0E241D]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-[11px] text-[#6E837A]">Masukkan kata sandi kamu</p>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#0B6E4F] hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#F5C2C2] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </p>
        )}

        {infoMessage && (
          <p className="flex items-start gap-2 rounded-xl border border-[#A7DFC3] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#065F46]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
            <span>{infoMessage}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !configured || lockSeconds > 0}
          className={AUTH_PRIMARY_BTN_CLASS}
        >
          {loading ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : null}
          <span>
            {loading
              ? "Memproses..."
              : lockSeconds > 0
                ? `Tunggu ${lockSeconds} detik...`
                : "Masuk"}
          </span>
          {!loading && lockSeconds === 0 && <ChevronRight aria-hidden="true" className="h-4 w-4" />}
        </button>

        <GoogleAuthButton label="Masuk dengan Google" onError={setError} />
      </form>

      {needsVerification && (
        <form
          onSubmit={handleVerifyOtp}
          className="mt-5 space-y-3 rounded-2xl border border-[#D4DDD8] bg-white p-4 shadow-xs"
        >
          <p className="text-center text-xs font-bold text-[#0B2B22]">
            Verifikasi Email dengan Kode OTP 6 Digit
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className={`${inputClass} text-center font-display text-lg font-bold tracking-[0.4em]`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#06523C] px-4 py-2 text-xs font-bold text-white hover:bg-[#086A4D] disabled:opacity-50"
            >
              {verifyingOtp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              Verifikasi
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendVerification()}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[#CBD6D0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B6E4F] hover:bg-[#F3F7F5] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              Kirim Ulang
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
