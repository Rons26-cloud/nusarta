"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Sparkles,
  TrendingUp,
  UserPlus,
} from "lucide-react";

const PREVIEW_DATA = {
  monthly: {
    label: "Bulan Ini",
    balance: "Rp 18.450.000",
    income: "Rp 12.500.000",
    expense: "Rp 4.820.000",
    savingsRate: "61%",
    bars: [42, 64, 52, 78, 60, 92, 74],
    days: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  },
  weekly: {
    label: "7 Hari",
    balance: "Rp 18.450.000",
    income: "Rp 3.200.000",
    expense: "Rp 1.140.000",
    savingsRate: "64%",
    bars: [35, 58, 44, 70, 50, 88, 66],
    days: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  },
} as const;

const RECENT_ITEMS = [
  { name: "Gaji Bulanan", category: "Pemasukan · Bank BCA", amount: "+ Rp 8.500.000", positive: true },
  { name: "Belanja Harian", category: "Makanan · GoPay", amount: "− Rp 185.000", positive: false },
  { name: "Tabungan Darurat", category: "Pindah Saldo · SeaBank", amount: "+ Rp 1.500.000", positive: true },
];

export function Hero() {
  const [period, setPeriod] = useState<"monthly" | "weekly">("monthly");
  const [hidden, setHidden] = useState(false);
  const current = PREVIEW_DATA[period];

  return (
    <section
      aria-label="NUSARTA"
      className="relative overflow-hidden border-b border-border bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#05291E] text-nusa-offwhite"
    >
      {/* Subtle decorative ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-nusa-gold/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-nusa-bright/20 blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-8 lg:py-24">
        {/* Left copy + Login / Register / Download actions */}
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-nusa-gold/35 bg-nusa-gold/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-nusa-goldlight">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            1 Akun · Web-APK &amp; Android · Sinkronisasi Cloud
          </div>

          <h1 className="mt-6 font-display text-3xl font-bold leading-[1.12] tracking-tight text-balance text-white sm:text-5xl lg:text-[3.5rem]">
            Keuanganmu,{" "}
            <span className="bg-gradient-to-r from-nusa-goldlight via-nusa-gold to-[#F5D67B] bg-clip-text text-transparent">
              Dalam Kendalimu.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#CFE0D7] sm:text-lg">
            Catat pemasukan, pengeluaran, pindah saldo antar akun, budget, hingga tujuan keuangan
            dalam satu tempat yang sederhana, cepat, dan aman. Daftar sekali dan pakai langsung di
            Web-APK maupun aplikasi Android.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-nusa-gold px-7 py-3.5 text-sm font-semibold text-nusa-deepest shadow-lg shadow-black/25 transition-all hover:bg-nusa-goldlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold sm:text-base"
            >
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Daftar Gratis
            </Link>

            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold sm:text-base"
            >
              <LogIn aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              Masuk Akun
            </Link>

            <Link
              href="/download"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-nusa-gold/50 bg-transparent px-5 py-3.5 text-sm font-semibold text-[#CFE0D7] transition-colors hover:border-nusa-gold hover:bg-nusa-gold/10 hover:text-white sm:text-base"
            >
              <Download aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              Download APK
            </Link>
          </div>

          <ul className="mt-9 grid grid-cols-1 gap-3 border-t border-white/10 pt-7 text-xs text-[#C6D9CF] sm:grid-cols-3 sm:text-sm">
            <li className="flex items-center gap-2">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-nusa-goldlight" />
              Gratis &amp; Tanpa Iklan
            </li>
            <li className="flex items-center gap-2">
              <Lock aria-hidden="true" className="h-4 w-4 shrink-0 text-nusa-goldlight" />
              PIN 6 Digit &amp; Biometrik
            </li>
            <li className="flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="h-4 w-4 shrink-0 text-nusa-goldlight" />
              Laporan Otomatis
            </li>
          </ul>
        </div>

        {/* Right signature NUSARTA interactive dashboard preview */}
        <div className="min-w-0">
          <div className="relative mx-auto max-w-md rounded-3xl border border-white/15 bg-[#07261C]/90 p-5 shadow-2xl shadow-black/40 backdrop-blur sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="relative h-9 w-9 overflow-hidden rounded-xl bg-white/10 p-1">
                  <Image
                    src="/nusarta02.webp"
                    alt=""
                    fill
                    className="object-contain p-1"
                    sizes="36px"
                    priority
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">NUSARTA Dashboard</p>
                  <p className="text-[11px] text-[#9EB8AC]">Pratinjau Interaktif</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-black/20 p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPeriod("monthly")}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 font-medium transition-colors ${
                    period === "monthly"
                      ? "bg-nusa-gold text-nusa-deepest"
                      : "text-[#B7CBBF] hover:text-white"
                  }`}
                >
                  Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod("weekly")}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 font-medium transition-colors ${
                    period === "weekly"
                      ? "bg-nusa-gold text-nusa-deepest"
                      : "text-[#B7CBBF] hover:text-white"
                  }`}
                >
                  7 Hari
                </button>
              </div>
            </div>

            {/* Balance card */}
            <div className="mt-4 rounded-2xl border border-nusa-gold/25 bg-gradient-to-br from-[#0B3C2D] to-[#06241B] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#B7CBBF]">Total Saldo Aktif</span>
                <button
                  type="button"
                  onClick={() => setHidden((v) => !v)}
                  aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#B7CBBF] transition-colors hover:bg-white/10 hover:text-white"
                >
                  {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {hidden ? "Rp ••••••••" : current.balance}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <p className="flex items-center gap-1 text-[11px] text-[#9EB8AC]">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#7ADFA8]" />
                    Pemasukan
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#7ADFA8]">
                    {hidden ? "••••••" : current.income}
                  </p>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <p className="flex items-center gap-1 text-[11px] text-[#9EB8AC]">
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#FF9B94]" />
                    Pengeluaran
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#FF9B94]">
                    {hidden ? "••••••" : current.expense}
                  </p>
                </div>
              </div>
            </div>

            {/* Cashflow chart */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Arus Kas ({current.label})</span>
                <span className="rounded-full bg-[#7ADFA8]/15 px-2 py-0.5 font-semibold text-[#7ADFA8]">
                  Rasio Tabungan {current.savingsRate}
                </span>
              </div>
              <div className="mt-3 flex h-24 items-end gap-2">
                {current.bars.map((height, index) => (
                  <div
                    key={current.days[index]}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <div className="flex h-full w-full items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          index === 5 ? "bg-nusa-gold" : "bg-[#10A474]/85"
                        }`}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[10px] text-[#9EB8AC]">
                      {current.days[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent transactions */}
            <div className="mt-4 space-y-2">
              {RECENT_ITEMS.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{item.name}</p>
                    <p className="truncate text-[11px] text-[#9EB8AC]">{item.category}</p>
                  </div>
                  <span
                    className={`shrink-0 font-semibold ${
                      item.positive ? "text-[#7ADFA8]" : "text-[#FF9B94]"
                    }`}
                  >
                    {hidden ? "••••" : item.amount}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
