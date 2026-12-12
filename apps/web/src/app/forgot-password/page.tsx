"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, Mail, RefreshCw } from "lucide-react";
import {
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
    if (token.length !== 6) {
      setError("Masukkan tepat 6 digit kode pemulihan dari email kamu.");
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

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <AuthShell
      title="Lupa Kata Sandi"
      subtitle={
        sent
          ? "Masukkan kode OTP 6 digit dari email kamu atau klik tautan reset yang kami kirim untuk membuat kata sandi baru."
          : "Masukkan email akun NUSARTA-mu untuk menerima kode OTP 6 digit dan tautan pengaturan ulang kata sandi."
      }
      footer={
        <Link href="/login" className="font-semibold text-nusa-goldlight hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#7ADFA8]" />
            <h2 className="mt-2 font-display text-lg font-bold text-white">Cek Email Pemulihan</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#CFE0D7]">
              Jika <strong className="text-white">{email}</strong> terdaftar, kami telah mengirim{" "}
              <strong className="text-white">kode OTP 6 digit</strong> dan{" "}
              <strong className="text-white">tautan reset</strong>. Kamu bisa langsung memasukkan
              kode di bawah ini atau mengklik tautan di email.
            </p>
          </div>

          <form onSubmit={handleVerifyRecoveryOtp} className="space-y-3">
            <div>
              <label
                htmlFor="recovery-otp"
                className="mb-1.5 block text-center text-xs font-medium text-[#CFE0D7]"
              >
                Kode OTP Pemulihan (6 Digit)
              </label>
              <input
                id="recovery-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className={`${inputClass} text-center font-display text-xl font-bold tracking-[0.4em]`}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/40 bg-red-500/20 px-3 py-2 text-xs text-red-100"
              >
                {error}
              </p>
            )}
            {infoMessage && (
              <p className="rounded-xl bg-emerald-500/20 px-3 py-2 text-xs text-emerald-100">
                {infoMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifyingOtp ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {verifyingOtp ? "Memverifikasi..." : "Verifikasi & Isi Kata Sandi Baru"}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
            <button
              type="button"
              disabled={cooldown > 0 || resending}
              onClick={() => void handleResend()}
              className="inline-flex items-center gap-1.5 font-medium text-nusa-goldlight hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : "Kirim ulang kode"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setOtpCode("");
                setError(null);
                setInfoMessage(null);
              }}
              className="inline-flex items-center gap-1 text-[#CFE0D7] hover:text-white hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ganti email
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Email Terdaftar
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {loading ? "Mengirim..." : "Kirim Kode & Tautan Reset"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
