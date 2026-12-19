"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const LOADING_MESSAGES = [
  "Memuat ruang kerja NUSARTA...",
  "Menyelaraskan saldo & akun keuanganmu...",
  "Memeriksa perlindungan keamanan sesi...",
  "Menyiapkan ringkasan arus kas terbaru...",
  "Hampir siap, keuanganmu dalam kendalimu...",
];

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
      className="fixed inset-0 z-50 flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#042A20] text-white select-none"
    >
      {/* Subtle ambient golden-emerald breathing glow for widescreen blending */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% 42%, rgba(212, 175, 55, 0.10) 0%, rgba(7, 92, 67, 0.16) 45%, rgba(4, 42, 32, 0) 78%)",
          animation: "nusarta-splash-breathe 3.6s ease-in-out infinite",
        }}
      />

      {/* Centered portrait splash frame matching official mobile splash artwork */}
      <motion.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative flex h-[100dvh] w-full max-w-[460px] flex-col items-center justify-end overflow-hidden"
      >
        {/* Official NUSARTA splash composition (Indonesia map, N logo, Balinese Meru temples, tagline) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/splash-nusarta.webp"
          alt="NUSARTA. Keuanganmu, Dalam Kendalimu. Dari Nusantara, untuk masa depan yang lebih baik."
          className="h-full w-full object-cover object-center"
          fetchPriority="high"
        />

        {/* Soft left & right edge feathering so desktop viewports blend seamlessly into #042A20 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-12 bg-gradient-to-r from-[#042A20] to-transparent sm:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-12 bg-gradient-to-l from-[#042A20] to-transparent sm:block"
        />

        {/* Animated rotating words + golden shimmer bar positioned cleanly over the calm water band */}
        <div className="pointer-events-none absolute inset-x-6 bottom-[12.5%] z-10 flex flex-col items-center gap-2.5">
          {/* Sleek shimmering golden loading bar */}
          <div className="relative h-1 w-44 overflow-hidden rounded-full bg-white/15 shadow-[0_0_12px_rgba(241,199,91,0.25)]">
            <div
              className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#F1C75B] to-transparent"
              style={{ animation: "nusarta-splash-shimmer 1.45s ease-in-out infinite" }}
            />
          </div>

          {/* Smooth slide-and-fade rotating status phrases */}
          <div className="flex h-7 w-full items-center justify-center overflow-hidden rounded-full border border-[#F1C75B]/25 bg-[#032219]/75 px-4 shadow-lg backdrop-blur-md">
            <AnimatePresence mode="wait">
              <motion.p
                key={LOADING_MESSAGES[index]}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                className="flex items-center gap-2 truncate text-center text-xs font-medium tracking-wide text-[#F4E7C0]"
              >
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F1C75B]" />
                </span>
                <span>{LOADING_MESSAGES[index]}</span>
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
