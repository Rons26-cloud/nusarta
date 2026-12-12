"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { AuthShell, translateAuthError } from "@/components/auth/AuthShell";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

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
  const configured = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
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
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() },
          ...(origin ? { emailRedirectTo: `${origin}/app` } : {}),
        },
      });
      if (signUpError) {
        setError(translateAuthError(signUpError.message));
        return;
      }
      if (data.session) {
        router.replace("/app");
      } else {
        setConfirmationSent(true);
      }
    } catch {
      setError("Gagal mendaftar. Periksa koneksi internetmu lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <AuthShell
      title="Buat Akun NUSARTA"
      subtitle="Mulai kelola keuangan pribadimu secara teratur dan sinkron di web maupun Android."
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
        <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#7ADFA8]" />
          <h2 className="font-display text-lg font-bold text-white">Cek Email Kamu</h2>
          <p className="text-sm leading-relaxed text-[#CFE0D7]">
            Kami telah mengirim tautan verifikasi ke <strong className="text-white">{email}</strong>.
            Buka email tersebut untuk mengaktifkan akun NUSARTA-mu.
          </p>
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-nusa-gold px-4 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            Lanjut ke Halaman Masuk
          </Link>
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
              placeholder="Contoh: Roni Pratama"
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
              Kata Sandi (min. 8 karakter)
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Buat kata sandi kuat"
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
