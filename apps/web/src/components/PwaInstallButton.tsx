"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isIosStandalone =
      typeof navigator !== "undefined" &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (
      isIosStandalone ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(display-mode: standalone)").matches)
    ) {
      setInstalled(true);
    }

    let removeVisibility: (() => void) | undefined;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          void reg.update();
          reg.addEventListener("updatefound", () => {
            const next = reg.installing;
            if (!next) return;
            next.addEventListener("statechange", () => {
              if (next.state === "installed" && navigator.serviceWorker.controller) {
                next.postMessage({ type: "SKIP_WAITING" });
              }
            });
          });
          const onVisible = () => {
            if (document.visibilityState === "visible") {
              void reg.update();
            }
          };
          document.addEventListener("visibilitychange", onVisible);
          removeVisibility = () => document.removeEventListener("visibilitychange", onVisible);
        })
        .catch(() => {
          /* ignore registration errors in unsupported environments */
        });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      removeVisibility?.();
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowManualHint((v) => !v);
  }

  if (installed) {
    return compact ? null : (
      <span className="inline-flex items-center gap-2 rounded-xl bg-positive/15 px-4 py-2.5 text-xs font-semibold text-positive">
        <CheckCircle2 className="h-4 w-4" />
        Web-APK sudah terpasang di perangkat ini
      </span>
    );
  }

  return (
    <div className={compact ? "" : "space-y-2"}>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={
          compact
            ? "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-nusa-gold/40 bg-nusa-gold/10 px-3 py-2 text-xs font-semibold text-nusa-goldlight transition-colors hover:bg-nusa-gold/20"
            : "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-nusa-primary px-5 py-3 text-sm font-semibold text-on-brand transition-colors hover:bg-nusa-primarydark"
        }
      >
        <Smartphone aria-hidden="true" className="h-4 w-4 shrink-0" />
        {deferredPrompt ? "Install Web-APK Sekarang" : "Install sebagai Web-APK"}
      </button>

      {showManualHint && (
        <p className="rounded-xl border border-border bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          <strong className="text-foreground">Pasang seperti aplikasi asli:</strong>{" "}
          Di <strong>iPhone (Safari)</strong> ketuk ikon <strong>Bagikan (↑)</strong> di bawah lalu
          pilih <strong>Tambah ke Layar Utama</strong>. Di <strong>Android (Chrome)</strong> ketuk
          menu <strong>⋮ → Instal aplikasi</strong>.
        </p>
      )}
    </div>
  );
}
