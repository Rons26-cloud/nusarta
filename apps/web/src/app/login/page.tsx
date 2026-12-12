"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LogIn, RefreshCw } from "lucide-react";
import {
  AuthShell,
  isEmailNotConfirmedError,
  normalizeEmail,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { ensureUserBootstrap } from "@/lib/finance-api";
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
  const configured = isSupabaseConfigured();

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
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/app");
    });
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setNeedsVerification(false);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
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
        setError(translateAuthError(signInError));
        if (isEmailNotConfirmedError(signInError)) {
          setNeedsVerification(true);
        }
        return;
      }
      if (!data.session || !data.user) {
        setError("Sesi login belum tersedia. Silakan coba lagi.");
        return;
      }
      await ensureUserBootstrap(supabase, data.user);
      router.replace("/app");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet kamu.");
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
        await ensureUserBootstrap(supabase, res.data.user);
      }
      router.replace("/app");
    } catch {
      setError("Verifikasi kode gagal. Periksa koneksi internet kamu.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <AuthShell
      title="Masuk ke NUSARTA"
      subtitle="Gunakan akun yang sama di Web-APK maupun aplikasi Android — seluruh data keuanganmu otomatis tersinkronisasi."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-semibold text-nusa-goldlight hover:underline">
            Daftar gratis
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
            Email
          </label>
          <input
            id="login-email"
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
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-medium text-[#CFE0D7]">
              Kata Sandi
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-nusa-goldlight hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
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

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100"
          >
            {error}
          </p>
        )}

        {infoMessage && (
          <p className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7ADFA8]" />
            <span>{infoMessage}</span>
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
            <LogIn aria-hidden="true" className="h-4 w-4" />
          )}
          {loading ? "Memproses..." : "Masuk"}
        </button>

        <GoogleAuthButton label="Masuk dengan Google" onError={setError} />
      </form>

      {needsVerification && (
        <form
          onSubmit={handleVerifyOtp}
          className="mt-5 space-y-3 rounded-2xl border border-nusa-gold/35 bg-black/25 p-4"
        >
          <p className="text-xs font-semibold text-nusa-goldlight">
            Verifikasi Email dengan Kode OTP 6 Digit
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Masukkan 6 digit kode OTP"
            className={`${inputClass} text-center font-display text-base font-bold tracking-[0.35em]`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {verifyingOtp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              Verifikasi &amp; Masuk
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendVerification()}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-50"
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
