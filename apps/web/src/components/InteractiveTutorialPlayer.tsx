"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Cloud,
  Fingerprint,
  Home,
  Landmark,
  Lock,
  Pause,
  PieChart,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Target,
  UserPlus,
  Video,
  Wallet,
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
    chapter: "1. Daftar & Ruang Kerja",
    title: "Daftar Akun & Pilih Ruang Kerja (Pribadi / Bisnis)",
    narration:
      "Buka nusarta.com di Web, iPhone, atau Android, daftar menggunakan email atau akun Google, lalu pilih ruang kerja Pribadi, Keluarga, atau Bisnis sesuai kebutuhanmu.",
    bullets: [
      "Klik Daftar Gratis di situs resmi nusarta.com atau aplikasi Android",
      "Isi nama tampilan, email, dan kata sandi (atau langsung Masuk dengan Google)",
      "Gunakan pemilih ruang kerja di kiri atas untuk memisahkan keuangan Pribadi, Keluarga, dan Bisnis",
    ],
    ctaLabel: "Daftar Gratis Sekarang",
    ctaHref: "/register",
  },
  {
    id: "pin",
    timeLabel: "00:08",
    chapter: "2. Keamanan PIN & 2FA",
    title: "Amankan dengan PIN 6 Digit, Biometrik & 2FA",
    narration:
      "Atur PIN 6 digit untuk melindungi saldo, aktifkan sidik jari / Face ID di HP, serta tambahkan 2FA Authenticator di menu Keamanan & Audit.",
    bullets: [
      "Buat PIN 6 digit dan aktifkan mode sembunyikan saldo di tempat umum",
      "Aktifkan sidik jari / pengenalan wajah pada perangkat yang mendukung",
      "Lupa PIN dapat direset aman lewat verifikasi kata sandi atau kode OTP email",
    ],
    ctaLabel: "Lihat Standar Keamanan",
    ctaHref: "/security",
  },
  {
    id: "accounts",
    timeLabel: "00:16",
    chapter: "3. Rekening & 160+ Kurs",
    title: "Tambahkan Akun Kas, Bank, E-Wallet & Mata Uang",
    narration:
      "Masukkan daftar sumber danamu seperti Tunai, BCA, Mandiri, SeaBank, GoPay, atau DANA lengkap dengan pilihan 160+ mata uang dunia yang dapat dicari cepat.",
    bullets: [
      "Buka menu Rekening & Akun lalu tekan + Tambah Akun",
      "Pilih jenis akun (Kas, Bank, E-Wallet, atau Kustom), cari mata uang, lalu isi saldo awal",
      "Total saldo terbagi rapi menjadi Kas, Bank, dan E-Wallet secara otomatis di Beranda",
    ],
    ctaLabel: "Buka Web App",
    ctaHref: "/app",
  },
  {
    id: "transactions",
    timeLabel: "00:24",
    chapter: "4. Catat, Struk & CSV",
    title: "Catat 1-Ketuk, Input Suara, Scan Struk & Impor CSV",
    narration:
      "Tekan tombol + emas untuk mencatat transaksi, pakai perintah suara, foto struk kamera di menu Impor & Scan Struk, atau unggah mutasi CSV rekening.",
    bullets: [
      "Catat Pemasukan, Pengeluaran, Pindah Saldo antar rekening, atau beri label #Tag",
      "Unggah CSV mutasi rekening atau foto struk belanja agar nominal terisi otomatis",
      "Tetap bisa mencatat saat offline dan otomatis tersinkronisasi saat kembali online",
    ],
    ctaLabel: "Mulai Catat Sekarang",
    ctaHref: "/register",
  },
  {
    id: "budget",
    timeLabel: "00:32",
    chapter: "5. Anggaran, Bisnis & Pajak",
    title: "Anggaran 50/30/20, Faktur Bisnis, Stok & Pajak",
    narration:
      "Atur batas pengeluaran bulanan dan Tantangan Menabung untuk pribadi, atau kelola Faktur Piutang, Tagihan Pemasok, Stok SKU, dan PPN/PPh untuk ruang kerja bisnis.",
    bullets: [
      "Template 50/30/20 di menu Anggaran otomatis membagi Kebutuhan, Keinginan, dan Tabungan",
      "Menu Bisnis & Keluarga menyediakan Faktur, Tagihan, Stok Produk, Aset Tetap, dan Persetujuan Dana",
      "Menu Pajak menghitung PPN (11%/12%) dan PPh (UMKM, PPh 21, PPh 23) secara rapi",
    ],
    ctaLabel: "Jelajahi Semua Fitur",
    ctaHref: "/features",
  },
  {
    id: "reports",
    timeLabel: "00:40",
    chapter: "6. Akuntansi & Google Sheets",
    title: "Pembukuan PSAK, Laporan PDF & Google Sheets",
    narration:
      "Pantau Laba Rugi, Neraca, Buku Besar, dan Neraca Saldo di menu Pembukuan & Neraca, gunakan Kalkulator 10 mode + Kurs Online, serta sinkronkan data ke Google Sheets.",
    bullets: [
      "Laporan lengkap: Laba Rugi, Neraca, Arus Kas, Buku Besar, Jurnal Umum, dan Kunci Periode",
      "Hubungkan sinkronisasi opsional ke Google Sheets di menu NUSARTA Connect",
      "Unduh Kartu Rekap Bulanan (PNG) atau laporan PDF siap cetak kapan saja",
    ],
    ctaLabel: "Buka Aplikasi / Download",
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

function TutorialBottomNav({
  activeStep,
  onJump,
}: {
  activeStep: number;
  onJump: (step: number) => void;
}) {
  return (
    <div className="mt-auto flex shrink-0 items-center justify-between border-t border-white/10 bg-black/25 px-3 pb-1.5 pt-2 text-[#8AA598]">
      <button
        type="button"
        onClick={() => onJump(0)}
        aria-label="Langkah Beranda"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full ${
          activeStep <= 1 ? "bg-nusa-gold/20 text-nusa-goldlight" : "hover:text-white"
        }`}
      >
        <Home className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onJump(2)}
        aria-label="Langkah Akun"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full ${
          activeStep === 2 ? "bg-nusa-gold/20 text-nusa-goldlight" : "hover:text-white"
        }`}
      >
        <Wallet className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onJump(3)}
        aria-label="Langkah Catat Transaksi"
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-nusa-gold text-nusa-deepest shadow ${
          activeStep === 3 ? "ring-2 ring-white/50" : ""
        }`}
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
      </button>
      <button
        type="button"
        onClick={() => onJump(4)}
        aria-label="Langkah Budget"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full ${
          activeStep === 4 ? "bg-nusa-gold/20 text-nusa-goldlight" : "hover:text-white"
        }`}
      >
        <PieChart className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onJump(5)}
        aria-label="Langkah Laporan"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full ${
          activeStep === 5 ? "bg-nusa-gold/20 text-nusa-goldlight" : "hover:text-white"
        }`}
      >
        <BarChart3 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function TutorialPhoneScene({
  stepId,
  onNext,
  onJump,
}: {
  stepId: string;
  onNext: () => void;
  onJump: (step: number) => void;
}) {
  if (stepId === "register") {
    return (
      <div className="flex h-full flex-col justify-between text-left text-white">
        <div className="px-4 pt-2">
          <div className="flex items-center gap-2.5">
            <div className="relative h-8 w-8 overflow-hidden rounded-xl bg-white/10 p-1">
              <Image src="/nusarta02.webp" alt="" fill className="object-contain p-0.5" sizes="32px" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Daftar Akun NUSARTA</p>
              <p className="text-[9.5px] text-[#9EB8AC]">Langsung masuk beranda · Tanpa ribet</p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5">
              <p className="text-[8.5px] text-[#9EB8AC]">Nama Tampilan</p>
              <p className="mt-0.5 text-xs font-semibold text-white">Rony Saputra</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5">
              <p className="text-[8.5px] text-[#9EB8AC]">Email</p>
              <p className="mt-0.5 text-xs font-semibold text-white">rony.saputra@email.com</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5">
              <p className="text-[8.5px] text-[#9EB8AC]">Kata Sandi (min. 6 karakter)</p>
              <p className="mt-0.5 text-xs font-semibold tracking-widest text-white">••••••••</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#7ADFA8]/30 bg-[#7ADFA8]/10 px-3 py-2 text-[9.5px] text-[#D8F3E5]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7ADFA8]" />
              <span>Akun langsung aktif &amp; masuk beranda menu!</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNext}
            className="relative mt-4 w-full rounded-xl bg-nusa-gold py-3 text-center text-xs font-bold text-nusa-deepest shadow-md transition-colors hover:bg-nusa-goldlight"
          >
            <span className="inline-flex items-center gap-1.5">
              <UserPlus className="h-4 w-4" />
              Daftar &amp; Masuk Beranda
            </span>
            <TapPulse className="-bottom-1 right-4" />
          </button>

          <p className="mt-2.5 text-center text-[9px] text-[#9EB8AC]">
            Ketuk tombol kuning di layar HP untuk lanjut ke Langkah 2
          </p>
        </div>

        <TutorialBottomNav activeStep={0} onJump={onJump} />
      </div>
    );
  }

  if (stepId === "pin") {
    return (
      <div className="flex h-full flex-col justify-between text-center text-white">
        <div className="px-4 pt-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-nusa-gold/20 text-nusa-goldlight">
            <Lock className="h-6 w-6" />
          </div>
          <p className="mt-2.5 font-display text-sm font-bold text-white">Buat PIN 6 Digit</p>
          <p className="mt-0.5 text-[10px] text-[#B7CBBF]">
            Lindungi saldo &amp; catatan transaksimu setiap kali aplikasi dibuka
          </p>

          <div className="mt-4 flex justify-center gap-2.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className="h-3 w-3 rounded-full border border-nusa-gold bg-nusa-gold"
              />
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-nusa-gold/40 bg-nusa-gold/10 p-4">
            <Fingerprint className="mx-auto h-9 w-9 text-nusa-goldlight" />
            <p className="mt-1.5 text-xs font-bold text-white">Aktifkan Biometrik?</p>
            <p className="mt-1 text-[10px] leading-relaxed text-[#CFE0D7]">
              Buka NUSARTA lebih cepat dengan sidik jari atau Face ID perangkatmu.
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-2 text-[10.5px] font-semibold">
              <button
                type="button"
                onClick={onNext}
                className="rounded-xl border border-white/15 py-2 text-[#CFE0D7] hover:bg-white/10"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={onNext}
                className="relative rounded-xl bg-nusa-gold py-2 text-nusa-deepest hover:bg-nusa-goldlight"
              >
                Aktifkan
                <TapPulse className="-right-1 -top-2" />
              </button>
            </div>
          </div>

          <p className="mt-3.5 text-[9.5px] text-[#9EB8AC]">
            Lupa PIN kapan saja? Reset aman lewat Kata Sandi atau OTP Email.
          </p>
        </div>

        <TutorialBottomNav activeStep={1} onJump={onJump} />
      </div>
    );
  }

  if (stepId === "accounts") {
    return (
      <div className="flex h-full flex-col justify-between text-left text-white">
        <div className="px-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white">Akun Keuangan</p>
              <p className="text-[9.5px] text-[#9EB8AC]">Tambahkan Kas, Bank &amp; E-Wallet</p>
            </div>
            <button
              type="button"
              onClick={onNext}
              className="relative rounded-full bg-nusa-gold px-3 py-1.5 text-[10px] font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              + Tambah
              <TapPulse className="-bottom-2 -left-2" />
            </button>
          </div>

          <div className="mt-3 rounded-2xl border border-nusa-gold/25 bg-gradient-to-br from-[#0B4131] to-[#052119] p-3.5">
            <p className="text-[9.5px] text-[#B7CBBF]">Total Saldo (4 Akun Aktif)</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white">Rp 18.450.000</p>
          </div>

          <div className="mt-3 space-y-2">
            {[
              { name: "Bank BCA", type: "BANK · Utama", bal: "Rp 11.200.000" },
              { name: "SeaBank", type: "BANK", bal: "Rp 4.500.000" },
              { name: "GoPay", type: "E-WALLET", bal: "Rp 1.850.000" },
              { name: "Dompet Tunai", type: "KAS", bal: "Rp 900.000" },
            ].map((a) => (
              <div
                key={a.name}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-nusa-gold/15 text-nusa-goldlight">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-white">{a.name}</p>
                    <p className="text-[8.5px] text-[#9EB8AC]">{a.type}</p>
                  </div>
                </div>
                <span className="text-[10.5px] font-bold text-[#7ADFA8]">{a.bal}</span>
              </div>
            ))}
          </div>
        </div>

        <TutorialBottomNav activeStep={2} onJump={onJump} />
      </div>
    );
  }

  if (stepId === "transactions") {
    return (
      <div className="flex h-full flex-col justify-between text-left text-white">
        <div className="px-4 pt-2">
          <p className="text-xs font-bold text-white">Catat Transaksi Cepat</p>
          <p className="text-[9.5px] text-[#9EB8AC]">Pemasukan, pengeluaran &amp; pindah saldo</p>

          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 text-center text-[10px] font-semibold">
            <span className="rounded-lg bg-red-500/85 py-1.5 text-white">Pengeluaran</span>
            <span className="py-1.5 text-[#9EB8AC]">Pemasukan</span>
            <span className="py-1.5 text-[#9EB8AC]">Pindah</span>
          </div>

          <div className="mt-3 rounded-2xl border border-white/15 bg-black/25 p-3">
            <p className="text-[8.5px] text-[#9EB8AC]">Nominal</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-[#FF9B94]">Rp 48.000</p>
          </div>

          <div className="mt-2.5 space-y-2">
            <div className="rounded-xl border border-white/15 bg-black/25 px-3 py-2.5">
              <p className="text-[8.5px] text-[#9EB8AC]">Judul Transaksi</p>
              <p className="text-[11px] font-semibold text-white">GoFood Ayam Geprek</p>
            </div>

            <div className="rounded-xl border border-nusa-gold/45 bg-nusa-gold/10 px-3 py-2.5">
              <p className="flex items-center gap-1 text-[9px] font-semibold text-nusa-goldlight">
                <Sparkles className="h-3.5 w-3.5" />
                Saran Kategori Otomatis
              </p>
              <p className="mt-1 text-[10.5px] font-bold text-white">Makanan &amp; Minuman ✓</p>
            </div>

            <div className="rounded-xl border border-white/15 bg-black/25 px-3 py-2.5">
              <p className="text-[8.5px] text-[#9EB8AC]">Sumber Akun</p>
              <p className="text-[10.5px] font-semibold text-white">GoPay · Saldo Rp 1.850.000</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNext}
            className="relative mt-3.5 w-full rounded-xl bg-nusa-gold py-3 text-center text-xs font-bold text-nusa-deepest shadow hover:bg-nusa-goldlight"
          >
            Simpan Transaksi
            <TapPulse className="-top-2 right-5" />
          </button>
        </div>

        <TutorialBottomNav activeStep={3} onJump={onJump} />
      </div>
    );
  }

  if (stepId === "budget") {
    return (
      <div className="flex h-full flex-col justify-between text-left text-white">
        <div className="px-4 pt-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-white">
            <PieChart className="h-4 w-4 text-nusa-goldlight" />
            Budget &amp; Tujuan Keuangan
          </p>
          <p className="mt-0.5 text-[9.5px] text-[#9EB8AC]">Kontrol belanja &amp; progres target</p>

          <div className="mt-3 space-y-2.5">
            {[
              { name: "Makanan & Minuman", pct: 70, info: "Terpakai Rp 1,4jt dari Rp 2,0jt" },
              { name: "Transportasi", pct: 55, info: "Terpakai Rp 410rb dari Rp 750rb" },
              { name: "Tagihan & Utilitas", pct: 84, info: "Terpakai Rp 840rb dari Rp 1,0jt" },
            ].map((b) => (
              <div key={b.name} className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
                <div className="flex justify-between text-[10.5px] font-semibold">
                  <span>{b.name}</span>
                  <span className="text-nusa-goldlight">{b.pct}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-nusa-gold" style={{ width: `${b.pct}%` }} />
                </div>
                <p className="mt-1 text-[8.5px] text-[#9EB8AC]">{b.info}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onNext}
            className="relative mt-3 w-full rounded-2xl border border-[#7ADFA8]/35 bg-[#0B4131] p-3.5 text-left transition-colors hover:bg-[#0E513D]"
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1.5">
                <Target className="h-4 w-4 text-[#7ADFA8]" />
                Tujuan: Dana Darurat
              </span>
              <span className="text-[#7ADFA8]">60%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/30">
              <div className="h-full w-[60%] rounded-full bg-[#7ADFA8]" />
            </div>
            <p className="mt-1.5 text-[9.5px] text-[#CFE0D7]">Rp 12.000.000 / Rp 20.000.000</p>
            <TapPulse className="-bottom-1 right-3" />
          </button>
        </div>

        <TutorialBottomNav activeStep={4} onJump={onJump} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between text-left text-white">
      <div className="px-4 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-white">Laporan &amp; Cloud Sync</p>
            <p className="text-[9.5px] text-[#9EB8AC]">Ringkasan otomatis lintas perangkat</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#7ADFA8]/20 px-2.5 py-0.5 text-[9px] font-semibold text-[#7ADFA8]">
            <Cloud className="h-3 w-3" /> Aktif
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-black/25 p-3">
            <p className="flex items-center gap-1 text-[9px] text-[#9EB8AC]">
              <ArrowDownLeft className="h-3.5 w-3.5 text-[#7ADFA8]" /> Pemasukan
            </p>
            <p className="mt-1 text-sm font-bold text-[#7ADFA8]">Rp 12,5jt</p>
          </div>
          <div className="rounded-xl bg-black/25 p-3">
            <p className="flex items-center gap-1 text-[9px] text-[#9EB8AC]">
              <ArrowUpRight className="h-3.5 w-3.5 text-[#FF9B94]" /> Pengeluaran
            </p>
            <p className="mt-1 text-sm font-bold text-[#FF9B94]">Rp 4,8jt</p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-semibold text-white">Arus Kas 6 Bulan</p>
            <span className="rounded-full bg-[#7ADFA8]/15 px-2 py-0.5 text-[9px] font-bold text-[#7ADFA8]">
              Rasio Hemat 61%
            </span>
          </div>
          <div className="mt-3 flex h-28 items-end gap-2">
            {[
              { m: "Apr", h: 48 },
              { m: "Mei", h: 64 },
              { m: "Jun", h: 56 },
              { m: "Jul", h: 78 },
              { m: "Agu", h: 70 },
              { m: "Sep", h: 94 },
            ].map((bar, i) => (
              <div key={bar.m} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div className="flex h-full w-full items-end">
                  <div
                    className={`w-full rounded-t-[4px] ${i === 5 ? "bg-nusa-gold" : "bg-[#10A474]"}`}
                    style={{ height: `${bar.h}%` }}
                  />
                </div>
                <span className="text-[8.5px] text-[#9EB8AC]">{bar.m}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onNext}
          className="relative mt-3 flex w-full items-center gap-2.5 rounded-xl border border-nusa-gold/35 bg-nusa-gold/10 px-3.5 py-2.5 text-left text-[10px] text-white transition-colors hover:bg-nusa-gold/20"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7ADFA8]" />
          <span>Tersinkronisasi real-time di Web-APK &amp; Android (1 Akun).</span>
          <TapPulse className="-top-2 right-2" />
        </button>
      </div>

      <TutorialBottomNav activeStep={5} onJump={onJump} />
    </div>
  );
}

export function InteractiveTutorialPlayer() {
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [stepProgress, setStepProgress] = useState(0);
  const dragStartX = useRef<number | null>(null);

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

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragStartX.current = e.clientX;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) >= 36) {
      selectStep(delta < 0 ? stepIndex + 1 : stepIndex - 1);
    }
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
              Sentuh tombol atau geser langsung di layar HP untuk mencoba tiap langkah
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
      <div className="grid items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:py-10">
        {/* Left: FULL-HEIGHT Touchable & Swipeable Real Smartphone */}
        <div className="min-w-0">
          <SmartphoneFrame
            statusTone="light"
            screenClassName="bg-gradient-to-b from-[#062219] via-[#072B20] to-[#041812] text-white"
            className="max-w-[316px] sm:max-w-[334px]"
          >
            <div
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              className="relative h-[508px] cursor-grab touch-pan-y overflow-hidden active:cursor-grabbing"
            >
              <div
                className="flex h-full transition-transform duration-300 ease-out"
                style={{ transform: `translateX(-${stepIndex * 100}%)` }}
              >
                {TUTORIAL_STEPS.map((s) => (
                  <div key={s.id} className="h-full w-full shrink-0">
                    <TutorialPhoneScene
                      stepId={s.id}
                      onNext={() => selectStep(stepIndex + 1)}
                      onJump={selectStep}
                    />
                  </div>
                ))}
              </div>
            </div>
          </SmartphoneFrame>
        </div>

        {/* Right: Step-by-Step Narration & Checklist */}
        <div className="min-w-0">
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={current.ctaHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight"
            >
              {current.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => selectStep(stepIndex + 1)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#CFE0D7] transition-colors hover:bg-white/15 hover:text-white"
            >
              Langkah Berikutnya
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Video Timeline & Chapter Controls */}
      <div className="border-t border-white/10 bg-black/30 px-5 py-4 sm:px-6">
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
