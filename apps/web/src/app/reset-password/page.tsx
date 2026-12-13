"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import {
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BTN_CLASS,
  AuthShell,
  parseRecoveryUrlState,
  translateAuthError,
} from "@/components/auth/AuthShell";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

type RecoveryPageStatus = "checking" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<RecoveryPageStatus>("checking");
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [invalidReason, setInvalidReason] = useState<string>(
    "Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa. Silakan minta kode atau tautan reset yang baru.",
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus("invalid");
      setInvalidReason("Koneksi Supabase belum dikonfigurasi.");
      return;
    }

    let cancelled = false;
    const urlState =
      typeof window !== "undefined"
        ? parseRecoveryUrlState(window.location.search, window.location.hash)
        : null;

    const markReady = (email: string | null | undefined) => {
      if (cancelled) return;
      setAccountEmail(email ?? null);
      setStatus("ready");
      if (typeof window !== "undefined" && (window.location.search || window.location.hash)) {
        window.history.replaceState({}, document.title, "/reset-password");
      }
    };

    if (urlState?.errorCode || urlState?.errorDescription) {
      setInvalidReason(
        translateAuthError({
          code: urlState.errorCode ?? undefined,
          message: urlState.errorDescription ?? urlState.errorCode ?? "otp_expired",
        }),
      );
      setStatus("invalid");
      return;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session?.user) {
        markReady(session.user.email);
      }
    });

    async function verifyRecoverySession() {
      if (!supabase) return;
      try {
        // 1. Support token_hash recovery links (e.g. custom Supabase email templates)
        if (urlState?.tokenHash && urlState.type === "recovery") {
          const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: urlState.tokenHash,
            type: "recovery",
          });
          if (cancelled) return;
          if (otpErr) {
            setInvalidReason(translateAuthError(otpErr));
            setStatus("invalid");
            return;
          }
          if (otpData.session?.user) {
            markReady(otpData.session.user.email);
            return;
          }
        }

        // 2. Check session already established by OTP verify or detectSessionInUrl
        const { data: initial } = await supabase.auth.getSession();
        if (cancelled) return;
        if (initial.session?.user) {
          markReady(initial.session.user.email);
          return;
        }

        // 3. Support PKCE ?code= links if detectSessionInUrl has not exchanged yet
        if (urlState?.code) {
          const { data: exchanged, error: exErr } = await supabase.auth.exchangeCodeForSession(
            urlState.code,
          );
          if (cancelled) return;
          if (exchanged.session?.user) {
            markReady(exchanged.session.user.email);
            return;
          }
          // Double-check in case detectSessionInUrl exchanged the code concurrently
          const { data: recheck } = await supabase.auth.getSession();
          if (cancelled) return;
          if (recheck.session?.user) {
            markReady(recheck.session.user.email);
            return;
          }
          if (exErr) {
            setInvalidReason(translateAuthError(exErr));
            setStatus("invalid");
            return;
          }
        }

        // 4. Give hash-based implicit recovery tokens a brief moment to settle
        if (urlState?.hasRecoveryToken) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          const { data: delayed } = await supabase.auth.getSession();
          if (cancelled) return;
          if (delayed.session?.user) {
            markReady(delayed.session.user.email);
            return;
          }
        }

        setStatus("invalid");
      } catch {
        if (!cancelled) {
          setInvalidReason(
            "Gagal memverifikasi tautan pemulihan. Pastikan tautan belum kedaluwarsa dan koneksi internet stabil.",
          );
          setStatus("invalid");
        }
      }
    }

    void verifyRecoverySession();

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Kata sandi baru minimal 6 karakter.");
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
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(translateAuthError(updateError));
        return;
      }
      setPassword("");
      setConfirmPassword("");
      // End the temporary recovery session so user signs in cleanly with the new password
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setStatus("done");
      setTimeout(() => router.replace("/login?reset=success"), 1800);
    } catch {
      setError("Gagal memperbarui kata sandi. Pastikan sesi pemulihan masih berlaku.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass = AUTH_INPUT_CLASS;

  return (
    <AuthShell
      title="Atur"
      titleAccent="Kata Sandi Baru"
      subtitle="Buat kata sandi baru untuk akun NUSARTA-mu agar bisa masuk kembali di Web-APK maupun Android."
      trustVariant="otp"
      footer={
        <Link href="/login" className="font-bold text-[#0B6E4F] hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {status === "checking" && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#D4DDD8] bg-white p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B6E4F]" />
          <p className="text-sm font-bold text-[#0B2B22]">Memverifikasi sesi pemulihan...</p>
          <p className="text-xs text-[#526A61]">Mohon tunggu sebentar.</p>
        </div>
      )}

      {status === "invalid" && (
        <div className="space-y-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <div>
            <h2 className="font-display text-base font-bold text-[#0B2B22]">
              Tautan atau Sesi Pemulihan Tidak Berlaku
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526A61]">{invalidReason}</p>
          </div>
          <Link href="/forgot-password" className={AUTH_PRIMARY_BTN_CLASS}>
            <Mail className="h-4 w-4" />
            Minta Kode / Tautan Reset Baru
          </Link>
        </div>
      )}

      {status === "done" && (
        <div className="space-y-4 rounded-2xl border border-[#A7DFC3] bg-white p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0B6E4F]/10 text-[#0B6E4F]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h2 className="font-display text-base font-extrabold text-[#0B2B22]">
              Kata Sandi Berhasil Diperbarui!
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#526A61]">
              Mengalihkan ke halaman masuk agar kamu bisa login dengan kata sandi baru...
            </p>
          </div>
          <Link href="/login?reset=success" className={AUTH_PRIMARY_BTN_CLASS}>
            Masuk Sekarang
          </Link>
        </div>
      )}

      {status === "ready" && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {accountEmail && (
            <div className="rounded-xl border border-[#A7DFC3] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
              Akun terverifikasi: <strong className="font-bold">{accountEmail}</strong>
            </div>
          )}

          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-[#3E564E]">
              Kata Sandi Baru (min. 6 karakter)
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi baru"
                className={`${inputClass} pr-11`}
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
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="mb-1.5 block text-xs font-semibold text-[#3E564E]"
            >
              Konfirmasi Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                id="confirm-new-password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={
                  showConfirm
                    ? "Sembunyikan konfirmasi kata sandi"
                    : "Tampilkan konfirmasi kata sandi"
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#5E746B] hover:text-[#0E241D]"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
