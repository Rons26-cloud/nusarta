"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  Fingerprint,
  KeyRound,
  Landmark,
  Lock,
  Pause,
  PieChart,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Target,
  UserPlus,
  Video,
} from "lucide-react";
import { SmartphoneFrame } from "./SmartphoneFrame";

interface TutorialStep {
  id: string;
  timeLabel: string;
  chapter: string;
  title: string;
  narration: string;
  bullets: string[];
  ctaLabel: string;
  ctaHref: string;
}

const STEP_DURATION_MS = 8000;

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "register",
    timeLabel: "00:00",
    chapter: "1. Daftar & OTP",
    title: "Daftar 1 Akun & Verifikasi OTP 6 Digit",
    narration:
      "Buka NUSARTA di Web-APK atau Android, isi nama, email, dan kata sandi (min. 6 karakter), lalu masukkan kode OTP 6 digit dari emailmu.",
    bullets: [
      "Klik Daftar Gratis di halaman utama atau aplikasi Android",
      "Masukkan nama tampilan, email aktif, dan kata sandi minimal 6 karakter",
      "Ketik kode OTP 6 digit dari email (atau klik tautan verifikasi)",
    ],
    ctaLabel: "Coba Daftar Gratis",
    ctaHref: "/register",
  },
  {
    id: "pin",
    timeLabel: "00:08",
    chapter: "2. Buat PIN 6 Digit",
    title: "Amankan dengan PIN 6 Digit & Biometrik",
    narration:
      "Setelah masuk, buat PIN 6 digit lalu konfirmasi ulang. Aktifkan sidik jari / Face ID agar buka aplikasi lebih cepat dan aman.",
    bullets: [
      "Buat 6 digit PIN lalu masukkan ulang untuk konfirmasi",
      "Aktifkan biometrik (sidik jari / Face ID) di perangkat yang mendukung",
      "Lupa PIN? Klik Lupa PIN untuk reset aman via kata sandi atau OTP email",
    ],
    ctaLabel: "Lihat Keamanan NUSARTA",
    ctaHref: "/security",
  },
  {
    id: "accounts",
    timeLabel: "00:16",
    chapter: "3. Tambah Akun",
    title: "Tambahkan Akun Kas, Bank & E-Wallet",
    narration:
      "Buat daftar tempat penyimpanan uangmu — seperti Dompet Tunai, Bank BCA, SeaBank, atau GoPay — lengkap dengan saldo awal masing-masing.",
    bullets: [
      "Buka menu Akun lalu tekan tombol + Tambah Akun",
      "Pilih jenis akun (Kas, Bank, E-Wallet, atau Kustom) dan isi saldo awal",
      "Total saldo seluruh akun langsung terhitung otomatis di Beranda",
    ],
    ctaLabel: "Buka Web App",
    ctaHref: "/app",
  },
  {
    id: "transactions",
    timeLabel: "00:24",
    chapter: "4. Catat Transaksi",
    title: "Catat Pemasukan, Pengeluaran & Pindah Saldo",
    narration:
      "Tekan tombol + emas di tengah bawah untuk mencatat transaksi harian. NUSARTA otomatis menyarankan kategori dari nama merchant.",
    bullets: [
      "Pilih jenis: Pengeluaran, Pemasukan, atau Pindah Saldo antar akun",
      "Masukkan nominal & judul (contoh: GoFood → otomatis disarankan Makanan)",
      "Saldo akun yang dipilih langsung diperbarui secara real-time",
    ],
    ctaLabel: "Mulai Catat Sekarang",
    ctaHref: "/register",
  },
  {
    id: "budget",
    timeLabel: "00:32",
    chapter: "5. Budget & Tujuan",
    title: "Atur Batas Budget & Target Tabungan",
    narration:
      "Tentukan batas pengeluaran bulanan per kategori agar tidak boros, sekaligus buat tujuan keuangan seperti Dana Darurat atau liburan.",
    bullets: [
      "Tetapkan batas budget bulanan (misal Makanan Rp 2 juta/bulan)",
      "Pantau indikator progres warna hijau, kuning, hingga peringatan batas",
      "Buat Tujuan Keuangan dan tambahkan progres tabungan kapan saja",
    ],
    ctaLabel: "Jelajahi Semua Fitur",
    ctaHref: "/features",
  },
  {
    id: "reports",
    timeLabel: "00:40",
    chapter: "6. Laporan & Sync",
    title: "Pantau Laporan & Sinkron Lintas Perangkat",
    narration:
      "Semua catatan otomatis terangkum menjadi grafik arus kas 6 bulan dan tersinkronisasi antara Web-APK dan aplikasi Android dengan 1 akun.",
    bullets: [
      "Lihat perbandingan pemasukan vs pengeluaran dan rasio tabungan",
      "Login dengan email yang sama di Android maupun Web-APK browser",
      "Data aman dilindungi enkripsi transport & Row Level Security (RLS)",
    ],
    ctaLabel: "Download Android / Web-APK",
    ctaHref: "/download",
  },
];

function TapPulse({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute flex h-7 w-7 items-center justify-center ${className}`}
    >
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-nusa-gold opacity-75" />
      <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-nusa-gold shadow-md" />
    </span>
  );
}

function TutorialPhoneScene({ stepId }: { stepId: string }) {
  if (stepId === "register") {
    return (
      <div className="flex h-full flex-col justify-between px-4 pb-3 pt-2 text-left text-white">
        <div>
          <div className="flex items-center gap-2">
            <div className="relative h-7 w-7 overflow-hidden rounded-lg bg-white/10 p-1">
              <Image src="/nusarta02.webp" alt="" fill className="object-contain p-0.5" sizes="28px" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-white">Daftar Akun NUSARTA</p>
              <p className="text-[8.5px] text-[#9EB8AC]">1 Akun · Web-APK &amp; Android</p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="rounded-xl border border-white/15 bg-black/25 px-3 py-2">
              <p className="text-[8px] text-[#9EB8AC]">Nama Tampilan</p>
              <p className="text-[10.5px] font-semibold text-white">Roni Pratama</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 px-3 py-2">
              <p className="text-[8px] text-[#9EB8AC]">Email</p>
              <p className="text-[10.5px] font-semibold text-white">roni@email.com</p>
            </div>
            <div className="rounded-xl border border-nusa-gold/50 bg-nusa-gold/10 px-3 py-2.5 text-center">
              <p className="flex items-center justify-center gap-1 text-[8.5px] font-semibold text-nusa-goldlight">
                <KeyRound className="h-3 w-3" />
                Masukkan Kode OTP 6 Digit
              </p>
              <div className="mt-1.5 flex justify-center gap-1.5">
                {["4", "8", "2", "9", "1", "6"].map((d, i) => (
                  <span
                    key={i}
                    className="flex h-7 w-6 items-center justify-center rounded-lg border border-nusa-gold/60 bg-black/35 font-display text-xs font-bold text-white"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-3 rounded-xl bg-nusa-gold py-2.5 text-center text-[10.5px] font-bold text-nusa-deepest">
          <span className="inline-flex items-center gap-1.5">
            <UserPlus className="h-3.5 w-3.5" />
            Verifikasi &amp; Masuk
          </span>
          <TapPulse className="-bottom-1 right-4" />
        </div>
      </div>
    );
  }

  if (stepId === "pin") {
    return (
      <div className="flex h-full flex-col items-center justify-between px-4 pb-3 pt-3 text-center text-white">
        <div>
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-nusa-gold/20 text-nusa-goldlight">
            <Lock className="h-5 w-5" />
          </div>
          <p className="mt-2 font-display text-xs font-bold text-white">Buat PIN 6 Digit</p>
          <p className="mt-0.5 text-[9px] text-[#B7CBBF]">Konfirmasi PIN &amp; aktifkan biometrik</p>
          <div className="mt-3 flex justify-center gap-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={`h-2.5 w-2.5 rounded-full border ${
                  i < 6 ? "border-nusa-gold bg-nusa-gold" : "border-white/30"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="relative mt-2 w-full rounded-2xl border border-nusa-gold/40 bg-nusa-gold/10 p-3">
          <Fingerprint className="mx-auto h-7 w-7 text-nusa-goldlight" />
          <p className="mt-1 text-[10px] font-bold text-white">Aktifkan Biometrik?</p>
          <p className="mt-0.5 text-[8.5px] text-[#CFE0D7]">
            Buka cepat pakai sidik jari atau Face ID
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[9.5px] font-semibold">
            <span className="rounded-lg border border-white/15 py-1.5 text-[#CFE0D7]">Nanti</span>
            <span className="relative rounded-lg bg-nusa-gold py-1.5 text-nusa-deepest">
              Aktifkan
              <TapPulse className="-right-1 -top-2" />
            </span>
          </div>
        </div>

        <p className="text-[8.5px] text-[#9EB8AC]">Di-hash PBKDF2-SHA256 · Reset PIN aman via OTP</p>
      </div>
    );
  }

  if (stepId === "accounts") {
    return (
      <div className="flex h-full flex-col justify-between px-3.5 pb-3 pt-2 text-left text-white">
        <div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-white">Akun Keuangan</p>
              <p className="text-[8.5px] text-[#9EB8AC]">Tambahkan Kas, Bank &amp; E-Wallet</p>
            </div>
            <span className="relative rounded-full bg-nusa-gold px-2.5 py-1 text-[9px] font-bold text-nusa-deepest">
              + Tambah
              <TapPulse className="-bottom-2 -left-2" />
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {[
              { name: "Bank BCA", type: "BANK", bal: "Rp 11.200.000" },
              { name: "GoPay", type: "E-WALLET", bal: "Rp 1.850.000" },
              { name: "Dompet Tunai", type: "KAS", bal: "Rp 900.000" },
            ].map((a) => (
              <div
                key={a.name}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-nusa-gold/15 text-nusa-goldlight">
                    <Landmark className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[10.5px] font-bold text-white">{a.name}</p>
                    <p className="text-[8px] text-[#9EB8AC]">{a.type}</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-[#7ADFA8]">{a.bal}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#7ADFA8]/30 bg-[#7ADFA8]/10 px-3 py-2 text-[9px] text-[#CFE0D7]">
          Total saldo seluruh akun otomatis muncul di Beranda.
        </div>
      </div>
    );
  }

  if (stepId === "transactions") {
    return (
      <div className="flex h-full flex-col justify-between px-3.5 pb-3 pt-2 text-left text-white">
        <div>
          <p className="text-[11px] font-bold text-white">Catat Transaksi Cepat</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 text-center text-[9px] font-semibold">
            <span className="rounded-lg bg-red-500/80 py-1 text-white">Keluar</span>
            <span className="py-1 text-[#9EB8AC]">Masuk</span>
            <span className="py-1 text-[#9EB8AC]">Pindah</span>
          </div>

          <div className="mt-2.5 rounded-xl border border-white/15 bg-black/25 p-2.5">
            <p className="text-[8px] text-[#9EB8AC]">Nominal</p>
            <p className="font-display text-lg font-bold text-[#FF9B94]">Rp 48.000</p>
          </div>

          <div className="mt-2 rounded-xl border border-white/15 bg-black/25 px-3 py-2">
            <p className="text-[8px] text-[#9EB8AC]">Judul Transaksi</p>
            <p className="text-[10.5px] font-semibold text-white">GoFood Ayam Geprek</p>
          </div>

          <div className="mt-2 rounded-xl border border-nusa-gold/45 bg-nusa-gold/10 px-3 py-2">
            <p className="flex items-center gap-1 text-[8.5px] font-semibold text-nusa-goldlight">
              <Sparkles className="h-3 w-3" />
              Saran Kategori Otomatis: Makanan &amp; Minuman
            </p>
          </div>
        </div>

        <div className="relative mt-2 rounded-xl bg-nusa-gold py-2.5 text-center text-[10.5px] font-bold text-nusa-deepest">
          Simpan Transaksi
          <TapPulse className="-top-2 right-5" />
        </div>
      </div>
    );
  }

  if (stepId === "budget") {
    return (
      <div className="flex h-full flex-col justify-between px-3.5 pb-3 pt-2 text-left text-white">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-white">
            <PieChart className="h-3.5 w-3.5 text-nusa-goldlight" />
            Budget &amp; Tujuan Keuangan
          </p>

          <div className="mt-2.5 space-y-2">
            {[
              { name: "Makanan & Minuman", pct: 70, info: "Rp 1,4jt / Rp 2jt" },
              { name: "Transportasi", pct: 55, info: "Rp 410rb / Rp 750rb" },
            ].map((b) => (
              <div key={b.name} className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
                <div className="flex justify-between text-[9.5px] font-semibold">
                  <span>{b.name}</span>
                  <span className="text-nusa-goldlight">{b.pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-nusa-gold" style={{ width: `${b.pct}%` }} />
                </div>
                <p className="mt-1 text-[8px] text-[#9EB8AC]">{b.info}</p>
              </div>
            ))}
          </div>

          <div className="relative mt-2.5 rounded-xl border border-[#7ADFA8]/35 bg-[#0B4131] p-2.5">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span className="flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-[#7ADFA8]" />
                Dana Darurat
              </span>
              <span className="text-[#7ADFA8]">60%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30">
              <div className="h-full w-[60%] rounded-full bg-[#7ADFA8]" />
            </div>
            <p className="mt-1 text-[8.5px] text-[#CFE0D7]">Rp 12jt / Rp 20jt terkumpul</p>
            <TapPulse className="-bottom-1 right-3" />
          </div>
        </div>

        <p className="text-center text-[8.5px] text-[#9EB8AC]">Pantau batas belanja agar target tercapai</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between px-3.5 pb-3 pt-2 text-left text-white">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-white">Laporan &amp; Cloud Sync</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#7ADFA8]/20 px-2 py-0.5 text-[8.5px] font-semibold text-[#7ADFA8]">
            <Cloud className="h-2.5 w-2.5" /> Aktif
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-black/25 p-2.5">
            <p className="flex items-center gap-1 text-[8.5px] text-[#9EB8AC]">
              <ArrowDownLeft className="h-3 w-3 text-[#7ADFA8]" /> Pemasukan
            </p>
            <p className="mt-0.5 text-xs font-bold text-[#7ADFA8]">Rp 12,5jt</p>
          </div>
          <div className="rounded-xl bg-black/25 p-2.5">
            <p className="flex items-center gap-1 text-[8.5px] text-[#9EB8AC]">
              <ArrowUpRight className="h-3 w-3 text-[#FF9B94]" /> Pengeluaran
            </p>
            <p className="mt-0.5 text-xs font-bold text-[#FF9B94]">Rp 4,8jt</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-xl border border-white/10 bg-black/25 p-2.5">
          <p className="text-[9.5px] font-semibold text-white">Rasio Tabungan 61%</p>
          <div className="mt-2 flex h-14 items-end gap-1.5">
            {[45, 62, 54, 76, 68, 92].map((h, i) => (
              <div key={i} className="flex h-full flex-1 items-end">
                <div
                  className={`w-full rounded-t-[3px] ${i === 5 ? "bg-nusa-gold" : "bg-[#10A474]"}`}
                  style={{ height: `${h}%` }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative flex items-center gap-2 rounded-xl border border-nusa-gold/35 bg-nusa-gold/10 px-3 py-2 text-[9px] text-white">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7ADFA8]" />
        <span>Tersinkronisasi di Web-APK &amp; Android (1 Akun).</span>
        <TapPulse className="-top-2 right-2" />
      </div>
    </div>
  );
}

export function InteractiveTutorialPlayer() {
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [stepProgress, setStepProgress] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const tickMs = 100;
    const increment = (tickMs / STEP_DURATION_MS) * 100;
    const timer = setInterval(() => {
      setStepProgress((prev) => {
        if (prev + increment >= 100) {
          setStepIndex((idx) => (idx + 1) % TUTORIAL_STEPS.length);
          return 0;
        }
        return prev + increment;
      });
    }, tickMs);
    return () => clearInterval(timer);
  }, [playing]);

  const current = TUTORIAL_STEPS[stepIndex];
  const totalElapsedSec = Math.min(
    TUTORIAL_STEPS.length * 8,
    Math.floor(stepIndex * 8 + (stepProgress / 100) * 8),
  );
  const formatClock = (sec: number) =>
    `00:${String(Math.max(0, sec)).padStart(2, "0")}`;

  function selectStep(next: number) {
    const normalized = (next + TUTORIAL_STEPS.length) % TUTORIAL_STEPS.length;
    setStepIndex(normalized);
    setStepProgress(0);
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-nusa-deepest via-[#06291F] to-[#041812] text-white shadow-2xl">
      {/* Top Video Player Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/25 px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-nusa-gold/20 text-nusa-goldlight">
            <Video className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-white sm:text-sm">
              Video Tutorial Interaktif · Cara Pakai NUSARTA
            </p>
            <p className="text-[11px] text-[#9EB8AC]">
              Panduan step-by-step dari daftar akun hingga laporan keuangan
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-semibold text-nusa-goldlight">
            <span className={`h-2 w-2 rounded-full ${playing ? "animate-pulse bg-[#7ADFA8]" : "bg-amber-300"}`} />
            {playing ? "Sedang Diputar" : "Dijeda"}
          </span>
          <span className="rounded-full bg-black/35 px-3 py-1 font-mono text-[11px] text-[#CFE0D7]">
            {formatClock(totalElapsedSec)} / 00:48
          </span>
        </div>
      </div>

      {/* Main Video Stage */}
      <div className="grid items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:py-10">
        {/* Left: Live Animated Phone Screen inside Real Smartphone Frame */}
        <div className="min-w-0">
          <SmartphoneFrame
            statusTone="light"
            screenClassName="bg-gradient-to-b from-[#062219] via-[#072B20] to-[#041812] text-white"
            className="max-w-[276px] sm:max-w-[292px]"
          >
            <div className="relative h-[340px] overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className="h-full"
                >
                  <TutorialPhoneScene stepId={current.id} />
                </motion.div>
              </AnimatePresence>
            </div>
          </SmartphoneFrame>
        </div>

        {/* Right: Step-by-Step Narration & Checklist */}
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.25 }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-nusa-gold/40 bg-nusa-gold/10 px-3 py-1 text-xs font-bold text-nusa-goldlight">
                <span>Langkah {stepIndex + 1} dari {TUTORIAL_STEPS.length}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{current.timeLabel}</span>
              </div>

              <h3 className="mt-4 font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
                {current.title}
              </h3>

              <p className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-4 text-sm leading-relaxed text-[#D8E7DF]">
                &ldquo;{current.narration}&rdquo;
              </p>

              <ol className="mt-5 space-y-2.5">
                {current.bullets.map((bullet, idx) => (
                  <li key={bullet} className="flex items-start gap-2.5 text-sm text-[#CFE0D7]">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-nusa-gold/20 text-[11px] font-bold text-nusa-goldlight">
                      {idx + 1}
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-6">
                <Link
                  href={current.ctaHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight"
                >
                  {current.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Video Timeline & Chapter Controls */}
      <div className="border-t border-white/10 bg-black/30 px-5 py-4 sm:px-6">
        {/* Segmented Timeline Scrubber */}
        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Timeline tutorial">
          {TUTORIAL_STEPS.map((s, i) => {
            const fillPct = i < stepIndex ? 100 : i === stepIndex ? stepProgress : 0;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectStep(i)}
                aria-label={`Lompat ke ${s.chapter}`}
                className="group py-1.5 text-left"
              >
                <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-nusa-gold transition-[width] duration-100"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Playback Controls + Chapter Selector */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectStep(stepIndex - 1)}
              aria-label="Langkah sebelumnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/15"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Jeda tutorial" : "Putar tutorial"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-nusa-gold text-nusa-deepest shadow hover:bg-nusa-goldlight"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => selectStep(stepIndex + 1)}
              aria-label="Langkah berikutnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/15"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setStepIndex(0);
                setStepProgress(0);
                setPlaying(true);
              }}
              aria-label="Ulangi dari awal"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-medium text-[#CFE0D7] hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ulangi
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TUTORIAL_STEPS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => selectStep(i)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  i === stepIndex
                    ? "bg-nusa-gold text-nusa-deepest"
                    : "border border-white/10 bg-white/5 text-[#B7CBBF] hover:bg-white/10 hover:text-white"
                }`}
              >
                {s.chapter}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
