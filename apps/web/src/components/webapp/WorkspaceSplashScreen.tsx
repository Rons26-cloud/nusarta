"use client";

import { useEffect, useState } from "react";

const LOADING_MESSAGES = [
  "Memuat ruang kerja NUSARTA...",
  "Menyelaraskan saldo & akun keuanganmu...",
  "Memeriksa perlindungan keamanan sesi...",
  "Menyiapkan ringkasan arus kas terbaru...",
  "Hampir siap, keuanganmu dalam kendalimu...",
];

export type SplashDisplayMode = "splash" | "refresh";

/**
 * Dual-mode workspace loader:
 * - `mode="splash"`: Shown on first entry / right after login — displays the iconic
 *   NUSARTA splash artwork (`/splash-nusarta.webp`) with full-bleed emerald feathering
 *   and `object-contain` so the top has zero seam lines and the bottom is never cropped.
 * - `mode="refresh"`: Shown on browser refresh / reload inside an active session —
 *   displays the crisp full-screen spinning gold ring around the official NUSARTA logo.
 */
export function WorkspaceSplashScreen({ mode = "splash" }: { mode?: SplashDisplayMode }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  if (mode === "refresh") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Memuat ulang ruang kerja NUSARTA"
        className="fixed inset-0 z-[100] flex h-[100dvh] w-screen select-none flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#031D16] via-[#042A20] to-[#021610] px-6 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 46%, rgba(241, 199, 91, 0.14) 0%, rgba(7, 92, 67, 0.22) 38%, rgba(3, 29, 22, 0) 72%)",
          }}
        />
        <div className="relative flex flex-col items-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-r-[#D9A93B]/65 border-t-[#F1C75B]"
              style={{ animationDuration: "0.95s" }}
            />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#031D16] shadow-[0_0_28px_rgba(241,199,91,0.22)] ring-1 ring-[#F1C75B]/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/android-chrome-192x192.png"
                alt="NUSARTA"
                width={56}
                height={56}
                className="h-14 w-14 rounded-2xl object-contain"
                fetchPriority="high"
              />
            </div>
          </div>
          <p
            data-no-translate="true"
            className="mt-5 font-display text-xl font-black tracking-[0.18em] text-white"
          >
            NUS<span className="text-[#F1C75B]">A</span>RT
            <span className="text-[#F1C75B]">A</span>
          </p>
          <p className="mt-2 text-center text-xs font-medium tracking-wide text-[#CFE0D7]">
            {LOADING_MESSAGES[index]}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat ruang kerja NUSARTA"
      className="fixed inset-0 z-[100] flex h-[100dvh] w-screen select-none items-center justify-center overflow-hidden bg-[#031E17] text-white"
    >
      {/* Seamless emerald ambient glow filling any screen aspect ratio */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 42%, rgba(212, 175, 55, 0.10) 0%, rgba(7, 92, 67, 0.16) 45%, rgba(3, 30, 23, 0) 78%)",
        }}
      />

      {/* Full-fit portrait artwork container: object-contain + feathered edges = ZERO top seam & ZERO bottom crop */}
      <div className="relative flex h-[100dvh] w-full max-w-[460px] items-center justify-center overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/splash-nusarta.webp"
          alt="NUSARTA. Keuanganmu, Dalam Kendalimu. Dari Nusantara, untuk masa depan yang lebih baik."
          className="h-full w-full object-contain object-center"
          fetchPriority="high"
        />

        {/* Soft edge feathering on all 4 sides so artwork blends invisibly into #031E17 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#031E17] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#031E17] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#031E17] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#031E17] to-transparent"
        />

        {/* Compact rotating loading bar & status pill safely above bottom safe area */}
        <div
          className="pointer-events-none absolute inset-x-6 z-10 flex flex-col items-center gap-2"
          style={{ bottom: "max(18px, env(safe-area-inset-bottom))" }}
        >
          <div className="relative h-1 w-40 overflow-hidden rounded-full bg-white/15 shadow-[0_0_12px_rgba(241,199,91,0.25)]">
            <div
              className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#F1C75B] to-transparent"
              style={{ animation: "nusarta-splash-shimmer 1.45s ease-in-out infinite" }}
            />
          </div>
          <div className="flex h-7 max-w-full items-center justify-center gap-2 rounded-full border border-[#F1C75B]/25 bg-[#032219]/80 px-4 shadow-lg backdrop-blur-md">
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#F1C75B]" />
            <span className="truncate text-center text-[11px] font-medium tracking-wide text-[#F4E7C0]">
              {LOADING_MESSAGES[index]}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
