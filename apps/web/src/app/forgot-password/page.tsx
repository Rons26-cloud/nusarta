"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, Mail, RefreshCw } from "lucide-react";
import {
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BTN_CLASS,
  AuthShell,
  isUserNotFoundError,
  normalizeEmail,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function requestRecovery(cleanEmail: string) {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error("Koneksi Supabase belum dikonfigurasi.");
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      ...(origin ? { redirectTo: `${origin}/reset-password` } : {}),
    });
    if (resetError && !isUserNotFoundError(resetError)) {
      throw resetError;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }

    setLoading(true);
    try {
      await requestRecovery(cleanEmail);
      setEmail(cleanEmail);
      setSent(true);
      setCooldown(60);
    } catch (err) {
      setError(
        err instanceof Error
          ? translateAuthError(err)
          : translateAuthError(err as { message?: string; code?: string; status?: number }),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyRecoveryOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
      return;
    }
    const token = otpCode.replace(/\D/g, "");
    if (token.length < 6 || token.length > 8) {
      setError("Masukkan 6 hingga 8 digit kode pemulihan dari email kamu.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const cleanEmail = normalizeEmail(email);
      const { data, error: verifyErr } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token,
        type: "recovery",
      });
      if (verifyErr) {
        setError(translateAuthError(verifyErr));
        return;
      }
      if (!data.session) {
        setError("Sesi pemulihan tidak terbentuk. Coba minta kode baru.");
        return;
      }
      router.replace("/reset-password?verified=1");
    } catch {
      setError("Gagal memverifikasi kode pemulihan. Periksa koneksi internet kamu.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfoMessage(null);
    setResending(true);
    try {
      await requestRecovery(normalizeEmail(email));
      setCooldown(60);
      setInfoMessage("Kode & tautan reset kata sandi baru telah dikirim.");
    } catch (err) {
      setError(
        err instanceof Error
          ? translateAuthError(err)
          : translateAuthError(err as { message?: string; code?: string; status?: number }),
      );
    } finally {
      setResending(false);
    }
  }

  const inputClass = AUTH_INPUT_CLASS;

  return (
    <AuthShell
      title="Lupa"
      titleAccent="Kata Sandi"
      trustVariant="otp"
      subtitle={
        sent
          ? "Masukkan kode OTP 6 digit dari email kamu atau klik tautan reset yang kami kirim untuk membuat kata sandi baru."
          : "Masukkan email akun NUSARTA-mu untuk menerima kode OTP 6 digit dan tautan pengaturan ulang kata sandi."
      }
      footer={
        <Link href="/login" className="font-bold text-[#0B6E4F] hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-2xl border border-[#D4DDD8] bg-white p-5 shadow-xs">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-2 font-display text-lg font-extrabold text-[#0B2B22]">
              Masukkan Kode Verifikasi
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526A61]">
              Kami telah mengirimkan kode 6 digit &amp; tautan reset ke{" "}
              <strong className="text-[#0B2B22]">{email}</strong>.
            </p>
          </div>

          <form onSubmit={handleVerifyRecoveryOtp} className="space-y-3">
            <div>
              <label
                htmlFor="recovery-otp"
                className="mb-1.5 block text-center text-xs font-semibold text-[#526A61]"
              >
                Kode OTP Pemulihan (6–8 Digit)
              </label>
              <input
                id="recovery-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="000000"
                className={`${inputClass} text-center font-display text-xl font-bold tracking-[0.35em]`}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[#F5C2C2] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
              >
                {error}
              </p>
            )}
            {infoMessage && (
              <p className="rounded-xl border border-[#A7DFC3] bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#065F46]">
                {infoMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length < 6}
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4EAE6] pt-3 text-xs">
            <button
              type="button"
              disabled={cooldown > 0 || resending}
              onClick={() => void handleResend()}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0B6E4F] hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              {cooldown > 0 ? `Kirim Ulang (00:${String(cooldown).padStart(2, "0")})` : "Kirim Ulang"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setOtpCode("");
                setError(null);
                setInfoMessage(null);
              }}
              className="inline-flex items-center gap-1 font-medium text-[#526A61] hover:text-[#0B2B22] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ganti email
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#3E564E]">
              Email Terdaftar
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B635A]"
              />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#F5C2C2] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !configured}
            className={AUTH_PRIMARY_BTN_CLASS}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {loading ? "Mengirim..." : "Kirim Kode & Tautan Reset"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
