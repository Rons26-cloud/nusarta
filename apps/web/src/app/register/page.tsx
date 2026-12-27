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
  User,
} from "lucide-react";
import {
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BTN_CLASS,
  AuthShell,
  isDuplicateSignupResult,
  normalizeEmail,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { ensureUserBootstrap, registerCurrentWebDevice } from "@/lib/finance-api";
import { evaluatePasswordSecurity } from "@/lib/security-guard";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [activeSessionEmail, setActiveSessionEmail] = useState<string | null>(null);
  const [signingOutActive, setSigningOutActive] = useState(false);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted || !data.session) return;
      const { data: userRes, error: userErr } = await supabase.auth.getUser();
      if (!mounted) return;
      if (userErr || !userRes.user) {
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
  }, []);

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
    } finally {
      setSigningOutActive(false);
    }
  }

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError("Masukkan nama tampilan minimal 2 karakter.");
      return;
    }
    const pwdCheck = evaluatePasswordSecurity(password);
    if (!pwdCheck.ok) {
      setError(pwdCheck.reason ?? "Kata sandi belum cukup kuat.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Layanan akun sedang tidak tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = normalizeEmail(email);
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { display_name: displayName.trim() },
          ...(origin ? { emailRedirectTo: `${origin}/app` } : {}),
        },
      });
      if (signUpError) {
        setError(translateAuthError(signUpError));
        return;
      }
      if (isDuplicateSignupResult(data.user)) {
        setError("Email ini sudah terdaftar. Silakan masuk dengan akunmu.");
        return;
      }
      if (data.session && data.user) {
        try {
          await Promise.race([
            Promise.allSettled([
              ensureUserBootstrap(supabase, data.user),
              registerCurrentWebDevice(supabase, data.user.id, "register"),
            ]),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]);
        } catch {
          // Non-blocking: WorkspaceContext completes bootstrap on /app.
        }
        window.location.assign("/app");
        return;
      }

      // If Supabase returned user without session, attempt immediate sign-in
      // so users enter the dashboard directly when Confirm Email is disabled.
      const { data: loginData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (loginData.session && loginData.user) {
        try {
          await Promise.race([
            Promise.allSettled([
              ensureUserBootstrap(supabase, loginData.user),
              registerCurrentWebDevice(supabase, loginData.user.id, "register"),
            ]),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]);
        } catch {
          // Non-blocking: WorkspaceContext completes bootstrap on /app.
        }
        window.location.assign("/app");
        return;
      }

      // Fallback only if server still enforces email confirmation
      setConfirmationSent(true);
      setCooldown(60);
    } catch (err) {
      setError(
        err instanceof Error
          ? translateAuthError(err)
          : "Gagal mendaftar. Periksa koneksi internetmu lalu coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const token = otpCode.replace(/\D/g, "");
    if (token.length !== 6) {
      setError("Masukkan tepat 6 digit kode OTP dari email kamu.");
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
        await ensureUserBootstrap(supabase, res.data.user);
      }
      router.replace("/app");
    } catch {
      setError("Verifikasi belum berhasil. Periksa koneksi internet kamu.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setError(null);
    setResendInfo(null);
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
      setCooldown(60);
      setResendInfo("Kode & tautan verifikasi baru sudah dikirim.");
    } catch {
      setError("Gagal mengirim ulang verifikasi.");
    } finally {
      setResending(false);
    }
  }

  const inputClass = AUTH_INPUT_CLASS;

  return (
    <AuthShell
      title="Buat Akun"
      titleAccent="NUSARTA"
      subtitle="Mulai kelola keuanganmu dengan lebih mudah, aman, dan terarah."
      trustVariant={confirmationSent ? "otp" : "register"}
    >
      {confirmationSent ? (
        <div className="space-y-4 rounded-2xl border border-[#D4DDD8] bg-white p-5 shadow-xs">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 font-display text-lg font-extrabold text-[#0B2B22]">
              Masukkan Kode Verifikasi
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526A61]">
              Kami telah mengirimkan kode 6 digit ke email kamu{" "}
              <strong className="text-[#0B2B22]">{normalizeEmail(email)}</strong>.
            </p>
          </div>

          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              aria-label="Kode OTP 6 digit"
              className={`${inputClass} text-center font-display text-xl font-bold tracking-[0.4em]`}
            />
            {error && (
              <p role="alert" className="rounded-xl border border-[#F5C2C2] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}
            {resendInfo && (
              <p className="rounded-xl border border-[#A7DFC3] bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
                {resendInfo}
              </p>
            )}
            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className={AUTH_PRIMARY_BTN_CLASS}
            >
              {verifyingOtp ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {verifyingOtp ? "Memverifikasi..." : "Verifikasi"}
            </button>
          </form>

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              disabled={cooldown > 0 || resending}
              onClick={() => void handleResend()}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0B6E4F] hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              {cooldown > 0 ? `Kirim Ulang (00:${String(cooldown).padStart(2, "0")})` : "Kirim Ulang"}
            </button>
            <Link href="/login" className="font-medium text-[#526A61] hover:text-[#0B2B22] hover:underline">
              Ke halaman masuk
            </Link>
          </div>
        </div>
      ) : (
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
                  {signingOutActive ? "Keluar..." : "Keluar & Daftar Baru"}
                </button>
              </div>
            </div>
          )}
          <div>
            <label htmlFor="reg-name" className="sr-only">
              Nama Lengkap
            </label>
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
              />
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Rony Saputra"
                className={`${inputClass} pl-10`}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#6E837A]">Masukkan nama lengkap kamu</p>
          </div>

          <div>
            <label htmlFor="reg-email" className="sr-only">
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
              />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className={`${inputClass} pl-10`}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#6E837A]">Masukkan email aktif kamu</p>
          </div>

          <div>
            <label htmlFor="reg-password" className="sr-only">
              Kata Sandi (min. 6 karakter)
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
              />
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata Sandi (min. 8 karakter, huruf & angka)"
                className={`${inputClass} pl-10 pr-11`}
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
            <p className="mt-1 text-[11px] text-[#6E837A]">
              Minimal 8 karakter dengan kombinasi huruf &amp; angka (hindari kata sandi umum)
            </p>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="sr-only">
              Konfirmasi Kata Sandi
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
              />
              <input
                id="reg-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Konfirmasi Kata Sandi"
                className={`${inputClass} pl-10`}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#6E837A]">Masukkan ulang kata sandi kamu</p>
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

          <button
            type="submit"
            disabled={loading || !configured}
            className={AUTH_PRIMARY_BTN_CLASS}
          >
            {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? "Mendaftarkan..." : "Daftar"}</span>
            {!loading && <ChevronRight aria-hidden="true" className="h-4 w-4" />}
          </button>

          <GoogleAuthButton label="Daftar dengan Google" onError={setError} />

          <div className="flex items-center gap-3 pt-1">
            <span className="h-px flex-1 bg-[#DCE5DF]" />
            <span className="text-xs text-[#6C8278]">Sudah punya akun?</span>
            <span className="h-px flex-1 bg-[#DCE5DF]" />
          </div>

          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#CBD6D0] bg-white px-5 py-2.5 text-sm font-bold text-[#0B6E4F] transition-colors hover:bg-[#F3F7F5]"
          >
            Masuk Sekarang
          </Link>

          <p className="text-center text-[11px] leading-relaxed text-[#6E837A]">
            Dengan mendaftar, kamu menyetujui{" "}
            <Link href="/terms" className="font-medium text-[#0B6E4F] underline">
              Syarat &amp; Ketentuan
            </Link>{" "}
            serta{" "}
            <Link href="/privacy" className="font-medium text-[#0B6E4F] underline">
              Kebijakan Privasi
            </Link>{" "}
            NUSARTA.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
