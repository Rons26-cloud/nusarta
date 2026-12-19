"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

interface InstallTutorialStep {
  step: number;
  timeLabel: string;
  shortLabel: string;
  title: string;
  badge: string;
  image: string;
  narration: string;
  bullets: string[];
}

const STEP_DURATION_MS = 8000;

export const AUTO_NOTIF_TUTORIAL_STEPS: InstallTutorialStep[] = [
  {
    step: 1,
    timeLabel: "00:00",
    shortLabel: "1. Buka Play Protect",
    title: "Buka Google Play Store → Foto Profil → Play Protect",
    badge: "Langkah 1 dari 6",
    image: "/tutorials/auto-notif-step-1.jpg?v=official-brand",
    narration:
      "Langkah pertama, buka Google Play Store di HP Android kamu, ketuk foto profil di pojok kanan atas, lalu pilih menu Play Protect.",
    bullets: [
      "Buka aplikasi Google Play Store di HP Android kamu.",
      "Ketuk Foto Profil akun Google di pojok kanan atas layar.",
      "Pilih menu Play Protect (ikon perisai).",
    ],
  },
  {
    step: 2,
    timeLabel: "00:08",
    shortLabel: "2. Matikan Sementara",
    title: "Ketuk Pengaturan (⚙️) & Matikan Sementara Play Protect",
    badge: "Langkah 2 dari 6",
    image: "/tutorials/auto-notif-step-2.jpg?v=official-brand",
    narration:
      "Langkah kedua, ketuk ikon gerigi pengaturan di pojok kanan atas Play Protect, lalu matikan sementara opsi Pindai aplikasi dengan Play Protect dan pilih Nonaktifkan.",
    bullets: [
      "Ketuk ikon Pengaturan (⚙️) di pojok kanan atas halaman Play Protect.",
      "Matikan tombol “Pindai aplikasi dengan Play Protect” sementara saat instalasi.",
      "Jika muncul konfirmasi, ketuk tombol Nonaktifkan.",
    ],
  },
  {
    step: 3,
    timeLabel: "00:16",
    shortLabel: "3. Instal APK v2.2.1",
    title: "Instal NUSARTA.apk (v2.2.1) dari Folder Unduhan",
    badge: "Langkah 3 dari 6",
    image: "/tutorials/auto-notif-step-3.jpg?v=official-brand",
    narration:
      "Langkah ketiga, buka file NUSARTA titik APK versi 2 titik 2 titik 1 dari folder unduhan, lalu ketuk tombol Instal dan tunggu sampai selesai.",
    bullets: [
      "Unduh NUSARTA.apk (v2.2.1) dari tombol Edisi Auto-Notif di atas.",
      "Buka file NUSARTA.apk di folder Unduhan / Downloads HP kamu.",
      "Ketuk Instal (aktifkan izin Install unknown apps jika diminta).",
    ],
  },
  {
    step: 4,
    timeLabel: "00:24",
    shortLabel: "4. Izin di NUSARTA",
    title: "Buka NUSARTA & Ketuk “Izinkan” pada Dialog Notifikasi Android",
    badge: "Langkah 4 dari 6",
    image: "/tutorials/auto-notif-step-4.jpg?v=real-notif",
    narration:
      "Langkah keempat, buka aplikasi NUSARTA. Saat muncul dialog izin sistem Android Izinkan NUSARTA mengakses notifikasi, ketuk tombol Izinkan untuk membuka menu Akses Notifikasi perangkat.",
    bullets: [
      "Masuk ke akun NUSARTA kamu di aplikasi Android hingga halaman Beranda tampil.",
      "Saat dialog izin Android “Izinkan NUSARTA mengakses notifikasi?” muncul, ketuk Izinkan.",
      "Kamu juga bisa membukanya kapan saja lewat menu Catat Otomatis Notifikasi.",
    ],
  },
  {
    step: 5,
    timeLabel: "00:32",
    shortLabel: "5. Android 13–16",
    title: "Khusus Android 13–16: Izinkan Setelan yang Dibatasi",
    badge: "Langkah 5 dari 6 · Khusus Android 13–16",
    image: "/tutorials/auto-notif-step-5.jpg?v=official-brand",
    narration:
      "Langkah kelima, khusus untuk Android 13 sampai 16, jika tombol izin notifikasi berwarna abu-abu, buka Pengaturan HP, pilih Aplikasi, pilih NUSARTA, ketuk titik tiga di pojok kanan atas, lalu pilih Izinkan setelan yang dibatasi.",
    bullets: [
      "Jika tombol akses notifikasi berwarna abu-abu / muncul “Setelan dibatasi”:",
      "Buka Pengaturan HP → Aplikasi → NUSARTA.",
      "Ketuk titik tiga (⋮) di pojok kanan atas → pilih “Izinkan setelan yang dibatasi”.",
    ],
  },
  {
    step: 6,
    timeLabel: "00:40",
    shortLabel: "6. Aktif & Selesai",
    title: "Aktifkan Akses Notifikasi & Nyalakan Kembali Play Protect",
    badge: "Langkah 6 dari 6 · Selesai!",
    image: "/tutorials/auto-notif-step-6.jpg?v=official-brand",
    narration:
      "Langkah terakhir, kembali ke Akses Notifikasi lalu aktifkan NUSARTA Auto-Catat Notifikasi Bank. Setelah aktif, Play Protect boleh dinyalakan kembali di Google Play Store. Sekarang setiap transaksi bank dan e-wallet langsung tercatat otomatis!",
    bullets: [
      "Kembali ke Akses Notifikasi → nyalakan toggle “NUSARTA Auto-Catat Notifikasi Bank”.",
      "Buka kembali Google Play Store → Play Protect → Pengaturan (⚙️) dan nyalakan lagi Play Protect.",
      "Selesai! Setiap notif pemasukan, pengeluaran & QRIS bank/e-wallet otomatis tercatat (OTP diabaikan).",
    ],
  },
];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AutoNotifInstallTutorial() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stepProgress, setStepProgress] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [zoomedStep, setZoomedStep] = useState<InstallTutorialStep | null>(null);
  const lastSpokenStep = useRef<number | null>(null);

  const totalSteps = AUTO_NOTIF_TUTORIAL_STEPS.length;
  const totalSeconds = (totalSteps * STEP_DURATION_MS) / 1000;
  const current = AUTO_NOTIF_TUTORIAL_STEPS[activeIndex];
  const elapsedSeconds =
    (activeIndex * STEP_DURATION_MS + (stepProgress / 100) * STEP_DURATION_MS) / 1000;

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis errors.
      }
    }
  }, []);

  const speakStep = useCallback(
    (stepIdx: number) => {
      if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          AUTO_NOTIF_TUTORIAL_STEPS[stepIdx].narration,
        );
        utter.lang = "id-ID";
        utter.rate = 0.98;
        window.speechSynthesis.speak(utter);
      } catch {
        // Best-effort voice narration.
      }
    },
    [voiceEnabled],
  );

  useEffect(() => {
    if (!playing) return;
    const tickMs = 80;
    const increment = (tickMs / STEP_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setStepProgress((prev) => {
        if (prev + increment >= 100) {
          setActiveIndex((idx) => {
            if (idx + 1 >= totalSteps) {
              setPlaying(false);
              return idx;
            }
            return idx + 1;
          });
          return 0;
        }
        return prev + increment;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [playing, totalSteps]);

  useEffect(() => {
    if (playing && voiceEnabled && lastSpokenStep.current !== activeIndex) {
      lastSpokenStep.current = activeIndex;
      speakStep(activeIndex);
    }
    if (!playing || !voiceEnabled) {
      stopSpeech();
      lastSpokenStep.current = null;
    }
  }, [activeIndex, playing, voiceEnabled, speakStep, stopSpeech]);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  function jumpToStep(index: number, autoStart = false) {
    const clamped = Math.max(0, Math.min(totalSteps - 1, index));
    setActiveIndex(clamped);
    setStepProgress(0);
    lastSpokenStep.current = null;
    if (autoStart) setPlaying(true);
  }

  function handleTogglePlay() {
    if (!playing && activeIndex === totalSteps - 1 && stepProgress >= 95) {
      setActiveIndex(0);
      setStepProgress(0);
    }
    setPlaying((prev) => !prev);
  }

  return (
    <div className="mt-6 rounded-2xl border border-white/15 bg-black/30 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-gold/20 text-nusa-goldlight">
            <Video aria-hidden="true" className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-bold text-white sm:text-base">
              Video Tutorial &amp; Panduan Gambar Langkah demi Langkah (6 Langkah)
            </h3>
            <p className="text-[11px] text-[#B7CBBF]">
              Tekan Putar untuk menonton simulasi video lengkap (dengan opsi suara narasi Indonesia)
              atau ketuk gambar untuk memperbesar.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-nusa-goldlight">
          {formatTimer(elapsedSeconds)} / {formatTimer(totalSeconds)}
        </span>
      </div>

      {/* Main Video Player Stage + Step Narration */}
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[300px_1fr]">
        {/* Portrait Video Frame */}
        <div className="mx-auto w-full max-w-[300px]">
          <div className="relative overflow-hidden rounded-[26px] border-2 border-nusa-gold/40 bg-[#04241B] shadow-2xl">
            {/* Top chapter bar */}
            <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-3.5 pb-4 pt-3">
              <span className="rounded-full bg-nusa-gold px-2.5 py-0.5 text-[10px] font-extrabold text-nusa-deepest shadow">
                {current.badge}
              </span>
              <button
                type="button"
                onClick={() => setZoomedStep(current)}
                aria-label={`Perbesar gambar ${current.title}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-colors hover:bg-black/80"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Step Image */}
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={playing ? "Jeda video tutorial" : "Putar video tutorial"}
              className="group relative block aspect-[9/17] w-full overflow-hidden bg-[#04241B] text-left"
            >
              <img
                key={current.image}
                src={current.image}
                alt={`Tutorial ${current.title}`}
                className="h-full w-full object-contain transition-opacity duration-300"
              />

              {/* Subtle center play overlay when paused */}
              {!playing && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/30">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/80 bg-nusa-gold/95 text-nusa-deepest shadow-2xl transition-transform group-hover:scale-105">
                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                  </span>
                </span>
              )}

              {/* Bottom live subtitle overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-3 pb-3 pt-8">
                <p className="rounded-lg bg-black/55 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white backdrop-blur-xs">
                  {current.narration}
                </p>
              </div>
            </button>
          </div>

          {/* 6-Segment Scrubber Progress Bar */}
          <div className="mt-3 grid grid-cols-6 gap-1" aria-label="Progres video tutorial">
            {AUTO_NOTIF_TUTORIAL_STEPS.map((s, idx) => {
              const fill =
                idx < activeIndex ? 100 : idx === activeIndex ? Math.max(8, stepProgress) : 0;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => jumpToStep(idx)}
                  aria-label={`Lompat ke Langkah ${s.step}`}
                  className="h-1.5 overflow-hidden rounded-full bg-white/20"
                >
                  <span
                    className="block h-full rounded-full bg-nusa-gold transition-all duration-75"
                    style={{ width: `${fill}%` }}
                  />
                </button>
              );
            })}
          </div>

          {/* Player Controls */}
          <div className="mt-3 flex items-center justify-between gap-1.5 rounded-2xl border border-white/15 bg-black/35 px-2.5 py-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-3 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Jeda" : "Putar"}
              </button>
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => jumpToStep(activeIndex - 1)}
                aria-label="Langkah sebelumnya"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={activeIndex === totalSteps - 1}
                onClick={() => jumpToStep(activeIndex + 1)}
                aria-label="Langkah berikutnya"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => jumpToStep(0, true)}
                aria-label="Ulangi dari langkah 1"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setVoiceEnabled((prev) => !prev)}
              aria-label={voiceEnabled ? "Matikan suara narasi" : "Nyalakan suara narasi Indonesia"}
              title={voiceEnabled ? "Suara Narasi Aktif" : "Nyalakan Suara Narasi"}
              className={`inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold transition-colors ${
                voiceEnabled
                  ? "bg-emerald-500/25 text-[#7ADFA8]"
                  : "bg-white/10 text-[#CFE0D7] hover:bg-white/20"
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{voiceEnabled ? "Suara ON" : "Suara"}</span>
            </button>
          </div>
        </div>

        {/* Step Details & 6-Image Gallery */}
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-nusa-gold/25 bg-white/5 p-4 sm:p-5">
            <span className="inline-block rounded-full bg-nusa-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-nusa-goldlight">
              {current.badge} &middot; {current.timeLabel}
            </span>
            <h4 className="mt-2 font-display text-base font-bold text-white sm:text-lg">
              {current.title}
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#E3EFE9] sm:text-sm">
              {current.bullets.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-nusa-goldlight"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setZoomedStep(current)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Lihat Gambar Penuh
              </button>
              {activeIndex < totalSteps - 1 ? (
                <button
                  type="button"
                  onClick={() => jumpToStep(activeIndex + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-1.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
                >
                  Lanjut ke Langkah {activeIndex + 2}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => jumpToStep(0, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/25 px-3.5 py-1.5 text-xs font-bold text-[#7ADFA8] hover:bg-emerald-500/35"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Tonton Ulang dari Awal
                </button>
              )}
            </div>
          </div>

          {/* Complete 6-Step Visual Thumbnail Grid */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#B7CBBF]">
              Semua 6 Gambar Panduan (Ketuk untuk Lompat)
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {AUTO_NOTIF_TUTORIAL_STEPS.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => jumpToStep(idx)}
                    className={`group overflow-hidden rounded-2xl border text-left transition-all ${
                      isActive
                        ? "border-nusa-gold bg-nusa-gold/15 ring-2 ring-nusa-gold/40"
                        : "border-white/15 bg-black/25 hover:border-white/35"
                    }`}
                  >
                    <div className="relative aspect-[9/17] w-full overflow-hidden bg-[#04241B]">
                      <img
                        src={item.image}
                        alt={item.shortLabel}
                        loading="lazy"
                        className="h-full w-full object-contain transition-opacity duration-300 group-hover:opacity-95"
                      />
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          isActive
                            ? "bg-nusa-gold text-nusa-deepest"
                            : "bg-black/70 text-white"
                        }`}
                      >
                        #{item.step}
                      </span>
                    </div>
                    <p className="truncate px-2.5 py-2 text-[11px] font-semibold text-white">
                      {item.shortLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Image Lightbox Modal */}
      {zoomedStep && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Gambar penuh ${zoomedStep.title}`}
          onClick={() => setZoomedStep(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-sm overflow-hidden rounded-3xl border border-nusa-gold/40 bg-[#04241B] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomedStep(null)}
              aria-label="Tutup pratinjau gambar"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomedStep.image}
              alt={zoomedStep.title}
              className="max-h-[75vh] w-full object-contain"
            />
            <div className="border-t border-white/10 p-4 text-xs text-[#E3EFE9]">
              <p className="font-bold text-nusa-goldlight">{zoomedStep.title}</p>
              <p className="mt-1 leading-relaxed">{zoomedStep.narration}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
