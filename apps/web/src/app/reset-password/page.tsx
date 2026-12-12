"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { AuthShell, translateAuthError } from "@/components/auth/AuthShell";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Kata sandi baru minimal 8 karakter.");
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
        setError(translateAuthError(updateError.message));
        return;
      }
      setDone(true);
      setTimeout(() => router.replace("/app"), 1500);
    } catch {
      setError("Gagal memperbarui kata sandi. Pastikan tautan reset masih berlaku.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <AuthShell
      title="Atur Kata Sandi Baru"
      subtitle="Masukkan kata sandi baru untuk akun NUSARTA-mu."
      footer={
        <Link href="/login" className="font-semibold text-nusa-goldlight hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {done ? (
        <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#7ADFA8]" />
          <p className="text-sm text-white">Kata sandi berhasil diperbarui! Mengalihkan ke dashboard...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Kata Sandi Baru
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="confirm-new-password" className="mb-1.5 block text-xs font-medium text-[#CFE0D7]">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="confirm-new-password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className={inputClass}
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
