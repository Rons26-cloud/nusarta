"use client";

import { useEffect, useState } from "react";

const LOADING_MESSAGES = [
  "Memuat ruang kerja NUSARTA...",
  "Menyelaraskan saldo & akun keuanganmu...",
  "Memeriksa keamanan sesi...",
  "Menyiapkan ringkasan keuangan...",
];

/**
 * Seamless edge-to-edge loading screen with spinning gold ring around the official
 * NUSARTA logo. Uses pure CSS full-bleed emerald background so there are NEVER
 * top seam lines or cropped bottom edges on any mobile/web viewport.
 */
export function WorkspaceSplashScreen() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat ruang kerja NUSARTA"
      className="fixed inset-0 z-[100] flex h-[100dvh] w-screen select-none flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#031D16] via-[#042A20] to-[#021610] px-6 text-white"
    >
      {/* Seamless soft ambient emerald-gold glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 46%, rgba(241, 199, 91, 0.14) 0%, rgba(7, 92, 67, 0.22) 38%, rgba(3, 29, 22, 0) 72%)",
        }}
      />

      {/* Centered Spinning Gold Ring + Official NUSARTA Logo */}
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          {/* Outer subtle ring */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-white/10"
          />
          {/* Smooth spinning golden loader ring */}
          <div
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-r-[#D9A93B]/65 border-t-[#F1C75B]"
            style={{ animationDuration: "0.95s" }}
          />
          {/* Inner glossy emerald badge holding the official NUSARTA logo */}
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

        {/* Crisp Brand Wordmark */}
        <p
          data-no-translate="true"
          className="mt-5 font-display text-xl font-black tracking-[0.18em] text-white"
        >
          NUS<span className="text-[#F1C75B]">A</span>RT
          <span className="text-[#F1C75B]">A</span>
        </p>

        {/* Clean status text */}
        <p className="mt-2 text-center text-xs font-medium tracking-wide text-[#CFE0D7]">
          {LOADING_MESSAGES[index]}
        </p>
      </div>
    </div>
  );
}
