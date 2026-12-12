"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";
import { AuthShell, translateAuthError } from "@/components/auth/AuthShell";
import { getSupabaseClient } from "@/lib/supabase";
import { ensureUserBootstrap } from "@/lib/finance-api";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function finishOAuth() {
      const supabase = getSupabaseClient();
      if (!supabase) {
        if (active) setError("Layanan autentikasi belum terkonfigurasi.");
        return;
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get("error_description") ?? params.get("error");
        if (oauthError) {
          if (active) setError(oauthError);
          return;
        }

        const code = params.get("code");
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            if (active) setError(translateAuthError(exchangeErr));
            return;
          }
        }

        const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr || !sessionData.session?.user) {
          if (active) {
            setError(
              sessionErr
                ? translateAuthError(sessionErr)
                : "Sesi Google tidak ditemukan. Silakan coba masuk kembali.",
            );
          }
          return;
        }

        await ensureUserBootstrap(supabase, sessionData.session.user);
        try {
          await supabase.rpc("log_security_event", {
            p_event_type: "google_login",
            p_metadata: { platform: "web" },
          });
        } catch {
          // Best-effort audit log.
        }

        if (active) router.replace("/app");
      } catch {
        if (active) setError("Gagal menyelesaikan proses masuk Google. Coba lagi.");
      }
    }

    finishOAuth();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AuthShell
      title="Menyelesaikan Masuk Google"
      subtitle="Menyiapkan akun NUSARTA dan menyinkronkan data keuanganmu."
      footer={
        <Link href="/login" className="font-semibold text-nusa-goldlight hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {error ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-xs text-red-100"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            Coba Masuk Lagi
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center text-sm text-[#CFE0D7]">
          <Loader2 className="h-7 w-7 animate-spin text-nusa-goldlight" />
          <p>Memverifikasi akun Google...</p>
        </div>
      )}
    </AuthShell>
  );
}
