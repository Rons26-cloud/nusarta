"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2, ShieldCheck, X } from "lucide-react";

export interface CookieConsentState {
  version: 1;
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

const COOKIE_NAME = "nusarta_cookie_consent";
const STORAGE_NAME = "nusarta.cookie_consent.v1";
const COOKIE_MAX_AGE_SECONDS = 180 * 24 * 60 * 60; // 180 days

function parseConsentString(raw: string): CookieConsentState | null {
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<CookieConsentState>;
    if (parsed && parsed.version === 1) {
      return {
        version: 1,
        essential: true,
        preferences: Boolean(parsed.preferences),
        analytics: Boolean(parsed.analytics),
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    /* ignore malformed cookie */
  }
  return null;
}

export function readCookieConsent(): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const part of cookies) {
    const [k, ...rest] = part.trim().split("=");
    if (k === COOKIE_NAME && rest.length > 0) {
      const parsed = parseConsentString(rest.join("="));
      if (parsed) return parsed;
    }
  }
  try {
    const local = window.localStorage.getItem(STORAGE_NAME);
    if (local) return parseConsentString(local);
  } catch {
    /* ignore */
  }
  return null;
}

export function writeCookieConsent(next: {
  preferences: boolean;
  analytics: boolean;
}): CookieConsentState {
  const state: CookieConsentState = {
    version: 1,
    essential: true,
    preferences: next.preferences,
    analytics: next.analytics,
    updatedAt: new Date().toISOString(),
  };
  const encoded = encodeURIComponent(JSON.stringify(state));
  if (typeof document !== "undefined") {
    const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE_NAME}=${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
  }
  try {
    window.localStorage.setItem(STORAGE_NAME, encoded);
  } catch {
    /* ignore */
  }
  return state;
}

export function CookieSettingsTrigger() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("nusarta-open-cookie-settings"))}
      className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-brand"
    >
      Pengaturan Cookie
    </button>
  );
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [preferences, setPreferences] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const existing = readCookieConsent();
    if (existing) {
      setPreferences(existing.preferences);
      setAnalytics(existing.analytics);
      setVisible(false);
    } else {
      const timer = window.setTimeout(() => setVisible(true), 500);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const onOpenSettings = () => {
      const existing = readCookieConsent();
      if (existing) {
        setPreferences(existing.preferences);
        setAnalytics(existing.analytics);
      }
      setCustomizing(true);
      setVisible(true);
    };
    window.addEventListener("nusarta-open-cookie-settings", onOpenSettings);
    return () => window.removeEventListener("nusarta-open-cookie-settings", onOpenSettings);
  }, []);

  if (!visible) return null;

  function handleAcceptAll() {
    writeCookieConsent({ preferences: true, analytics: true });
    setVisible(false);
    setCustomizing(false);
  }

  function handleEssentialOnly() {
    writeCookieConsent({ preferences: false, analytics: false });
    setVisible(false);
    setCustomizing(false);
  }

  function handleSaveCustom() {
    writeCookieConsent({ preferences, analytics });
    setVisible(false);
    setCustomizing(false);
  }

  return (
    <aside
      role="dialog"
      aria-label="Persetujuan Cookie"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-3xl rounded-3xl border border-nusa-gold/30 bg-card/95 p-5 text-foreground shadow-2xl backdrop-blur-md sm:inset-x-6 sm:bottom-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-nusa-primary/12 text-brand">
            <Cookie className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold text-foreground sm:text-base">
              Kami Menggunakan Cookie
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              NUSARTA memakai cookie esensial agar situs dan sesi akun berjalan aman, serta cookie
              preferensi untuk menyimpan tema dan bahasamu.{" "}
              <Link href="/cookies" className="font-semibold text-brand hover:underline">
                Baca Kebijakan Cookie
              </Link>
              .
            </p>
          </div>
        </div>
        {customizing && (
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Tutup pengaturan cookie"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {customizing && (
        <div className="mt-4 space-y-2.5 border-t border-border pt-4 text-xs">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <p className="flex items-center gap-1.5 font-bold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                Cookie Esensial
              </p>
              <p className="text-[11px] text-muted-foreground">
                Diperlukan untuk keamanan, sesi masuk, dan fungsi dasar situs.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-positive/15 px-2.5 py-1 text-[10px] font-bold text-positive">
              Selalu Aktif
            </span>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <p className="font-bold text-foreground">Cookie Preferensi</p>
              <p className="text-[11px] text-muted-foreground">
                Menyimpan pilihan tema gelap/terang, bahasa, dan mata uang.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences}
              onChange={(e) => setPreferences(e.target.checked)}
              className="h-4 w-4 accent-nusa-primary"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <p className="font-bold text-foreground">Cookie Analitik</p>
              <p className="text-[11px] text-muted-foreground">
                Membantu kami memahami halaman yang paling bermanfaat tanpa melacak data transaksi.
              </p>
            </div>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="h-4 w-4 accent-nusa-primary"
            />
          </label>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {!customizing ? (
          <>
            <button
              type="button"
              onClick={() => setCustomizing(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Atur Cookie
            </button>
            <button
              type="button"
              onClick={handleEssentialOnly}
              className="inline-flex min-h-10 items-center rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:border-brand"
            >
              Hanya Esensial
            </button>
            <button
              type="button"
              onClick={handleAcceptAll}
              className="inline-flex min-h-10 items-center rounded-xl bg-nusa-gold px-5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              Terima Semua
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleEssentialOnly}
              className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Hanya Esensial
            </button>
            <button
              type="button"
              onClick={handleSaveCustom}
              className="inline-flex min-h-10 items-center rounded-xl bg-nusa-gold px-5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              Simpan Pilihan
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
