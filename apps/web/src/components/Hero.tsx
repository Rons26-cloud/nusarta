"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Home,
  Lock,
  LogIn,
  PieChart,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  User,
  UserPlus,
  Wallet,
} from "lucide-react";
import { SmartphoneFrame } from "./SmartphoneFrame";

const PREVIEW_DATA = {
  monthly: {
    label: "Bulan Ini",
    balance: "Rp 18.450.000",
    income: "Rp 12,5jt",
    expense: "Rp 4,8jt",
    savingsRate: "61%",
    bars: [42, 64, 52, 78, 60, 92, 74],
    days: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  },
  weekly: {
    label: "7 Hari",
    balance: "Rp 18.450.000",
    income: "Rp 3,2jt",
    expense: "Rp 1,1jt",
    savingsRate: "64%",
    bars: [35, 58, 44, 70, 50, 88, 66],
    days: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  },
} as const;

const RECENT_ITEMS = [
  { name: "Gaji Bulanan", category: "Pemasukan · Bank BCA", amount: "+ Rp 8.500.000", positive: true },
  { name: "Belanja Harian", category: "Makanan · GoPay", amount: "− Rp 185.000", positive: false },
  { name: "Tabungan Darurat", category: "Pindah · SeaBank", amount: "+ Rp 1.500.000", positive: true },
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

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14 lg:px-8 lg:py-24">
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
            dalam satu aplikasi yang rapi, cepat, dan aman. Daftar sekali dan pakai langsung di
            Web-APK maupun Android.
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
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-nusa-gold/45 bg-transparent px-5 py-3.5 text-sm font-semibold text-[#CFE0D7] transition-colors hover:border-nusa-gold hover:bg-nusa-gold/10 hover:text-white sm:text-base"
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

        {/* Right Realistic Flagship Smartphone Interactive Preview */}
        <div className="relative min-w-0 py-2">
          {/* Subtle floating verification pills on wide desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-4 top-16 z-20 hidden items-center gap-2 rounded-2xl border border-white/15 bg-[#07261C]/90 px-3.5 py-2 text-xs text-white shadow-xl backdrop-blur xl:flex"
          >
            <ShieldCheck className="h-4 w-4 text-nusa-goldlight" />
            <span className="font-medium">PIN 6 Digit &amp; RLS</span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 bottom-20 z-20 hidden items-center gap-2 rounded-2xl border border-nusa-gold/30 bg-[#07261C]/90 px-3.5 py-2 text-xs text-white shadow-xl backdrop-blur xl:flex"
          >
            <span className="h-2 w-2 rounded-full bg-[#7ADFA8]" />
            <span className="font-medium">Cloud Sync Aktif</span>
          </div>

          <SmartphoneFrame
            statusTone="light"
            screenClassName="bg-gradient-to-b from-[#062219] via-[#07291E] to-[#051C14] text-white"
          >
            <div className="px-3.5 pb-1 pt-1">
              {/* App top bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="relative h-7 w-7 overflow-hidden rounded-lg bg-white/10 p-1">
                    <Image
                      src="/nusarta02.webp"
                      alt=""
                      fill
                      className="object-contain p-0.5"
                      sizes="28px"
                      priority
                    />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold leading-tight text-white">NUSARTA</p>
                    <p className="text-[9px] text-[#9EB8AC]">Pratinjau Interaktif</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-black/30 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPeriod("monthly")}
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 font-semibold transition-colors ${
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
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 font-semibold transition-colors ${
                      period === "weekly"
                        ? "bg-nusa-gold text-nusa-deepest"
                        : "text-[#B7CBBF] hover:text-white"
                    }`}
                  >
                    7 Hari
                  </button>
                </div>
              </div>

              {/* Balance Card */}
              <div className="mt-3 rounded-2xl border border-nusa-gold/25 bg-gradient-to-br from-[#0B4131] via-[#083226] to-[#052119] p-3.5 shadow-lg shadow-black/25">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-medium text-[#B7CBBF]">Total Saldo Aktif</span>
                  <button
                    type="button"
                    onClick={() => setHidden((v) => !v)}
                    aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#B7CBBF] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="mt-0.5 font-display text-[22px] font-bold tracking-tight text-white">
                  {hidden ? "Rp ••••••••" : current.balance}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-black/25 px-2.5 py-1.5">
                    <p className="flex items-center gap-1 text-[9.5px] text-[#9EB8AC]">
                      <ArrowDownLeft className="h-3 w-3 text-[#7ADFA8]" />
                      Pemasukan
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#7ADFA8]">
                      {hidden ? "••••••" : current.income}
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/25 px-2.5 py-1.5">
                    <p className="flex items-center gap-1 text-[9.5px] text-[#9EB8AC]">
                      <ArrowUpRight className="h-3 w-3 text-[#FF9B94]" />
                      Pengeluaran
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#FF9B94]">
                      {hidden ? "••••••" : current.expense}
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick action chips inside screen */}
              <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
                {[
                  { label: "Catat", icon: Plus },
                  { label: "Pindah", icon: ArrowLeftRight },
                  { label: "Budget", icon: PieChart },
                  { label: "Tujuan", icon: Target },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] py-1.5"
                    >
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-nusa-gold/15 text-nusa-goldlight">
                        <Icon className="h-3 w-3" />
                      </span>
                      <span className="text-[9px] font-medium text-[#CFE0D7]">{item.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Cashflow Chart */}
              <div className="mt-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-white">Arus Kas ({current.label})</span>
                  <span className="rounded-full bg-[#7ADFA8]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#7ADFA8]">
                    Hemat {current.savingsRate}
                  </span>
                </div>
                <div className="mt-2.5 flex h-16 items-end gap-1.5">
                  {current.bars.map((height, index) => (
                    <div
                      key={current.days[index]}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div className="flex h-full w-full items-end">
                        <div
                          className={`w-full rounded-t-[4px] transition-all duration-300 ${
                            index === 5 ? "bg-nusa-gold" : "bg-[#10A474]/85"
                          }`}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[8.5px] text-[#9EB8AC]">
                        {current.days[index]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="mt-2.5 space-y-1.5">
                {RECENT_ITEMS.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.04] px-2.5 py-2 text-[10.5px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold leading-tight text-white">{item.name}</p>
                      <p className="truncate text-[9px] text-[#9EB8AC]">{item.category}</p>
                    </div>
                    <span
                      className={`shrink-0 font-bold ${
                        item.positive ? "text-[#7ADFA8]" : "text-[#FF9B94]"
                      }`}
                    >
                      {hidden ? "••••" : item.amount}
                    </span>
                  </div>
                ))}
              </div>

              {/* Mobile App Bottom Nav Bar */}
              <div className="mt-3 flex items-center justify-between border-t border-white/10 px-2 pt-2 text-[#8AA598]">
                <span className="inline-flex h-7 w-10 items-center justify-center rounded-full bg-nusa-gold/20 text-nusa-goldlight">
                  <Home className="h-3.5 w-3.5" />
                </span>
                <Wallet className="h-3.5 w-3.5" />
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-nusa-gold text-nusa-deepest shadow-md shadow-black/30">
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                </span>
                <PieChart className="h-3.5 w-3.5" />
                <User className="h-3.5 w-3.5" />
              </div>
            </div>
          </SmartphoneFrame>
        </div>
      </div>
    </section>
  );
}
