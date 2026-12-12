"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { translateAuthError } from "@/components/auth/AuthShell";

type Props = {
  label?: string;
  onError?: (message: string) => void;
};

export function GoogleAuthButton({ label = "Lanjutkan dengan Google", onError }: Props) {
  const [loading, setLoading] = useState(false);
  const configured = isSupabaseConfigured();

  async function handleGoogleLogin() {
    const supabase = getSupabaseClient();
    if (!supabase || loading) return;
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (error) {
        const lower = error.message.toLowerCase();
        const message = lower.includes("provider is not enabled")
          ? "Login Google belum diaktifkan di Supabase Dashboard (Authentication → Providers → Google)."
          : translateAuthError(error);
        onError?.(message);
        setLoading(false);
      }
    } catch {
      onError?.("Gagal terhubung ke layanan Google. Periksa koneksi internet kamu.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-white/15" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#8AA598]">
          atau
        </span>
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <button
        type="button"
        disabled={loading || !configured}
        onClick={handleGoogleLogin}
        className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/20 bg-white px-5 py-3 text-sm font-semibold text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F4F7F5] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#075C43]" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
            />
          </svg>
        )}
        <span>{loading ? "Menghubungkan Google..." : label}</span>
      </button>
    </div>
  );
}
