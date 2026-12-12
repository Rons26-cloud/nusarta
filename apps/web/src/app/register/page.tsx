"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, RefreshCw, UserPlus } from "lucide-react";
import {
  AuthShell,
  isDuplicateSignupResult,
  normalizeEmail,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { ensureUserBootstrap } from "@/lib/finance-api";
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
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/app");
    });
  }, [router]);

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
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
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
        await ensureUserBootstrap(supabase, data.user);
        router.replace("/app");
        return;
      }

      // If Supabase returned user without session, attempt immediate sign-in
      // so users enter the dashboard directly when Confirm Email is disabled.
      const { data: loginData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (loginData.session && loginData.user) {
        await ensureUserBootstrap(supabase, loginData.user);
        router.replace("/app");
        return;
      }

      // Fallback only if server still enforces email confirmation
      setConfirmationSent(true);
      setCooldown(60);
    } catch {
      setError("Gagal mendaftar. Periksa koneksi internetmu lalu coba lagi.");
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

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <AuthShell
      title="Buat Akun NUSARTA"
      subtitle="Daftar sekali — langsung masuk ke beranda menu di Web-APK maupun Android. Email hanya digunakan untuk pemulihan kata sandi atau reset PIN jika lupa."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-semibold text-nusa-goldlight hover:underline">
            Masuk di sini
          </Link>
        </>
      }
    >
      {confirmationSent ? (
        <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#7ADFA8]" />
            <h2 className="mt-2 font-display text-lg font-bold text-white">Verifikasi Email Kamu</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#CFE0D7]">
              Kami telah mengirim verifikasi ke{" "}
              <strong className="text-white">{normalizeEmail(email)}</strong>. Klik tautan di email
              atau masukkan kode OTP 6 digit di bawah ini.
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
              <p role="alert" className="rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
                {error}
              </p>
            )}
            {resendInfo && (
              <p className="rounded-xl bg-emerald-500/20 px-3 py-2 text-xs text-emerald-100">
                {resendInfo}
              </p>
            )}
            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {verifyingOtp ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {verifyingOtp ? "Memverifikasi..." : "Verifikasi & Masuk"}
            </button>
          </form>

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              disabled={cooldown > 0 || resending}
              onClick={() => void handleResend()}
              className="inline-flex items-center gap-1.5 font-medium text-nusa-goldlight hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : "Kirim ulang kode"}
            </button>
            <Link href="/login" className="text-[#CFE0D7] hover:text-white hover:underline">
              Ke halaman masuk
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Nama Tampilan
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: Rony Saputra"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Kata Sandi (min. 6 karakter)
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Buat kata sandi (min. 6 karakter)"
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#9EB8AC] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Konfirmasi Kata Sandi
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi"
              className={inputClass}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !configured}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-5 py-3 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus aria-hidden="true" className="h-4 w-4" />
            )}
            {loading ? "Mendaftarkan..." : "Daftar Sekarang"}
          </button>

          <GoogleAuthButton label="Daftar dengan Google" onError={setError} />

          <p className="text-center text-[11px] leading-relaxed text-[#8AA598]">
            Dengan mendaftar, kamu menyetujui{" "}
            <Link href="/terms" className="text-[#CFE0D7] underline">
              Syarat &amp; Ketentuan
            </Link>{" "}
            serta{" "}
            <Link href="/privacy" className="text-[#CFE0D7] underline">
              Kebijakan Privasi
            </Link>{" "}
            NUSARTA.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
