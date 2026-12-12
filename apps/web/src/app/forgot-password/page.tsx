"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { AuthShell, translateAuthError } from "@/components/auth/AuthShell";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
      return;
    }

    setLoading(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${origin}/reset-password`,
      });
      if (resetError) {
        setError(translateAuthError(resetError.message));
        return;
      }
      setSent(true);
    } catch {
      setError("Gagal mengirim email pemulihan. Coba lagi nanti.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Lupa Kata Sandi"
      subtitle="Masukkan email akun NUSARTA-mu untuk menerima tautan pengaturan ulang kata sandi."
      footer={
        <Link href="/login" className="font-semibold text-nusa-goldlight hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#7ADFA8]" />
          <p className="text-sm leading-relaxed text-[#CFE0D7]">
            Jika email <strong className="text-white">{email}</strong> terdaftar, tautan reset kata
            sandi sudah dikirim. Silakan cek kotak masuk atau spam.
          </p>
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !configured}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-5 py-3 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {loading ? "Mengirim..." : "Kirim Tautan Reset"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
