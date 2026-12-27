"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, AlertCircle } from "lucide-react";
import { AUTH_PRIMARY_BTN_CLASS, AuthShell, translateAuthError } from "@/components/auth/AuthShell";
import { getSupabaseClient } from "@/lib/supabase";
import { ensureUserBootstrap, registerCurrentWebDevice } from "@/lib/finance-api";

export default function AuthCallbackPage() {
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

        const { data: initialSessionData } = await supabase.auth.getSession();
        let activeSession = initialSessionData.session ?? null;

        const code = params.get("code");
        if (!activeSession && code) {
          const { data: exchangeData, error: exchangeErr } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchangeData?.session) {
            activeSession = exchangeData.session;
          } else if (exchangeErr) {
            // detectSessionInUrl: true may have just finished exchanging the same PKCE code.
            const { data: retrySessionData } = await supabase.auth.getSession();
            if (retrySessionData.session) {
              activeSession = retrySessionData.session;
            } else {
              if (active) setError(translateAuthError(exchangeErr));
              return;
            }
          }
        }

        if (!activeSession) {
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
          activeSession = sessionData.session;
        }

        try {
          await Promise.race([
            Promise.allSettled([
              ensureUserBootstrap(supabase, activeSession.user),
              registerCurrentWebDevice(supabase, activeSession.user.id, "login"),
            ]),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]);
        } catch {
          // Non-blocking: WorkspaceContext will complete bootstrap on /app.
        }
        try {
          await supabase.rpc("log_security_event", {
            p_event_type: "google_login",
            p_metadata: { platform: "web" },
          });
        } catch {
          // Best-effort audit log.
        }

        if (active) {
          window.location.replace("/app");
        }
      } catch (err) {
        if (active) {
          const msg =
            err instanceof Error
              ? translateAuthError(err)
              : "Gagal menyelesaikan proses masuk Google. Silakan coba lagi.";
          setError(msg);
        }
      }
    }

    finishOAuth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthShell
      title="Masuk dengan"
      titleAccent="Google"
      subtitle="Menyiapkan akun NUSARTA dan menyinkronkan data keuanganmu."
      trustVariant="otp"
      footer={
        <Link href="/login" className="font-bold text-[#0B6E4F] hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {error ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#F5C2C2] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
          <Link href="/login" className={AUTH_PRIMARY_BTN_CLASS}>
            Coba Masuk Lagi
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center text-sm text-[#526A61]">
          <Loader2 className="h-7 w-7 animate-spin text-[#0B6E4F]" />
          <p className="font-medium">Memverifikasi akun Google...</p>
        </div>
      )}
    </AuthShell>
  );
}
