"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { appScreens } from "@/lib/data";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CheckCircle2,
  Cloud,
  Delete,
  Fingerprint,
  Home,
  Landmark,
  Lock,
  Pause,
  PieChart,
  Play,
  Plus,
  Sparkles,
  Star,
  Target,
  Wallet,
} from "lucide-react";
import { SmartphoneFrame } from "./SmartphoneFrame";
import styles from "./PhoneMockup.module.css";

interface AppSlide {
  id: string;
  shortLabel: string;
  title: string;
  darkScreen?: boolean;
}

const SLIDES: AppSlide[] = [
  { id: "dashboard", shortLabel: "Beranda", title: "Beranda & Total Saldo" },
  { id: "accounts", shortLabel: "Akun", title: "Kelola Multi-Akun" },
  { id: "transaction", shortLabel: "Catat", title: "Catat Transaksi & Smart Kategori" },
  { id: "budget", shortLabel: "Budget", title: "Budget & Tujuan Keuangan" },
  { id: "reports", shortLabel: "Laporan", title: "Laporan & Sinkronisasi Cloud" },
  { id: "security", shortLabel: "PIN", title: "Kunci PIN 6 Digit & Biometrik", darkScreen: true },
];

const BARS = [38, 56, 44, 72, 52, 90, 66];
const DAYS = ["S", "S", "R", "K", "J", "S", "M"];

function InteractiveBottomNav({
  activeIndex,
  onSelect,
  dark = false,
}: {
  activeIndex: number;
  onSelect: (index: number) => void;
  dark?: boolean;
}) {
  const baseClass = dark
    ? "border-white/10 bg-[#051B14]/95 text-[#9EB8AC]"
    : "border-[#DCE6E0] bg-white/95 text-[#6B8177]";
  const activeClass = dark
    ? "bg-nusa-gold/20 text-nusa-goldlight"
    : "bg-[#075C43]/15 text-[#075C43]";

  return (
    <div
      className={`mt-auto flex shrink-0 items-center justify-between border-t px-2.5 pb-1.5 pt-2 ${baseClass}`}
    >
      <button
        type="button"
        onClick={() => onSelect(0)}
        aria-label="Buka Beranda"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
          activeIndex === 0 ? activeClass : "hover:opacity-80"
        }`}
      >
        <Home className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelect(1)}
        aria-label="Buka Akun"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
          activeIndex === 1 ? activeClass : "hover:opacity-80"
        }`}
      >
        <Wallet className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelect(2)}
        aria-label="Catat Transaksi"
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D9A726] text-[#05291E] shadow-sm transition-transform active:scale-95 ${
          activeIndex === 2 ? "ring-2 ring-[#075C43]/50 ring-offset-1" : ""
        }`}
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
      </button>
      <button
        type="button"
        onClick={() => onSelect(3)}
        aria-label="Buka Budget"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
          activeIndex === 3 ? activeClass : "hover:opacity-80"
        }`}
      >
        <PieChart className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelect(4)}
        aria-label="Buka Laporan"
        className={`inline-flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
          activeIndex === 4 ? activeClass : "hover:opacity-80"
        }`}
      >
        <BarChart3 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function SlideContent({ id, onSelect }: { id: string; onSelect: (index: number) => void }) {
  if (id === "dashboard") {
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="px-3.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative h-7 w-7 overflow-hidden rounded-lg bg-[#075C43]/10 p-1">
                <Image src="/nusarta02.webp" alt="" fill className="object-contain p-0.5" sizes="28px" />
              </div>
              <div>
                <p className="text-[9.5px] leading-tight text-[#4E635A]">Halo, Selamat Pagi</p>
                <p className="text-[11.5px] font-bold leading-tight text-[#082E27]">Nusantara User</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelect(5)}
                aria-label="Kunci PIN"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D6E2DB] bg-white text-[#075C43] transition-colors hover:bg-[#EAF4EE]"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
              <span className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D6E2DB] bg-white text-[#075C43]">
                <Bell className="h-3.5 w-3.5" />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#D9A726]" />
              </span>
            </div>
          </div>

          <div className="mt-2.5 rounded-2xl bg-gradient-to-br from-[#064A37] via-[#075C43] to-[#0B6E4F] p-3 text-white shadow-md shadow-[#064A37]/20">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] font-medium text-white/80">Total Saldo Aktif</p>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[8.5px] font-semibold text-[#F6DE8D]">
                4 Akun
              </span>
            </div>
            <p className="mt-0.5 font-display text-[21px] font-bold tracking-tight text-white">
              Rp 18.450.000
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5">
                <p className="flex items-center gap-1 text-[8.5px] text-white/75">
                  <ArrowDownLeft className="h-3 w-3 text-[#7ADFA8]" />
                  Pemasukan
                </p>
                <p className="text-[10.5px] font-semibold text-[#7ADFA8]">Rp 12,5jt</p>
              </div>
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5">
                <p className="flex items-center gap-1 text-[8.5px] text-white/75">
                  <ArrowUpRight className="h-3 w-3 text-[#FFB4AE]" />
                  Pengeluaran
                </p>
                <p className="text-[10.5px] font-semibold text-[#FFB4AE]">Rp 4,8jt</p>
              </div>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
            {[
              { label: "Catat", icon: Plus, target: 2, tint: "bg-[#075C43]/10 text-[#075C43]" },
              { label: "Akun", icon: ArrowLeftRight, target: 1, tint: "bg-[#D9A726]/15 text-[#9C720A]" },
              { label: "Budget", icon: PieChart, target: 3, tint: "bg-[#075C43]/10 text-[#075C43]" },
              { label: "PIN", icon: Lock, target: 5, tint: "bg-[#D9A726]/15 text-[#9C720A]" },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => onSelect(act.target)}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#DCE6E0] bg-white py-1.5 transition-colors hover:border-[#075C43]/40"
                >
                  <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${act.tint}`}>
                    <Icon className="h-2.5 w-2.5" />
                  </span>
                  <span className="text-[8.5px] font-semibold text-[#082E27]">{act.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 rounded-2xl border border-[#DCE6E0] bg-white p-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-[#082E27]">Arus Kas Mingguan</p>
              <span className="rounded-full bg-[#066D49]/10 px-1.5 py-0.5 text-[8px] font-semibold text-[#066D49]">
                Hemat 61%
              </span>
            </div>
            <div className="mt-1.5 flex h-11 items-end gap-1.5">
              {BARS.map((height, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
                  <div className="flex h-full w-full items-end">
                    <div
                      className={`w-full rounded-t-[3px] ${i === 5 ? "bg-[#D9A726]" : "bg-[#075C43]/75"}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[7.5px] font-medium text-[#6C8278]">{DAYS[i]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2 space-y-1.5">
            {[
              { name: "Gaji Bulanan", sub: "Bank BCA · Hari ini", amount: "+ Rp 8.500.000", pos: true },
              { name: "GoFood Makan Siang", sub: "GoPay · Kemarin", amount: "− Rp 48.000", pos: false },
            ].map((tx) => (
              <div key={tx.name} className="flex items-center gap-2 rounded-xl border border-[#E3ECE7] bg-white px-2.5 py-1.5">
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    tx.pos ? "bg-[#066D49]/10 text-[#066D49]" : "bg-[#B1302F]/10 text-[#B1302F]"
                  }`}
                >
                  {tx.pos ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-semibold leading-tight text-[#082E27]">{tx.name}</p>
                  <p className="truncate text-[8.5px] text-[#5C7369]">{tx.sub}</p>
                </div>
                <span className={`whitespace-nowrap text-[9.5px] font-bold ${tx.pos ? "text-[#066D49]" : "text-[#B1302F]"}`}>
                  {tx.amount}
                </span>
              </div>
            ))}
          </div>
        </div>

        <InteractiveBottomNav activeIndex={0} onSelect={onSelect} />
      </div>
    );
  }

  if (id === "accounts") {
    const accounts = [
      { name: "Bank BCA", type: "BANK", balance: "Rp 11.200.000", primary: true, num: "•••• 4821" },
      { name: "SeaBank Tabungan", type: "BANK", balance: "Rp 4.500.000", primary: false, num: "•••• 1094" },
      { name: "GoPay", type: "E-WALLET", balance: "Rp 1.850.000", primary: false, num: "0812-••••-901" },
      { name: "Dompet Tunai", type: "KAS", balance: "Rp 900.000", primary: false, num: "Kas harian" },
    ];
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="px-3.5 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-bold text-[#082E27]">Akun Keuangan</p>
              <p className="text-[9px] text-[#5C7369]">Kas, Bank &amp; E-Wallet</p>
            </div>
            <button
              type="button"
              onClick={() => onSelect(2)}
              className="inline-flex items-center gap-1 rounded-full bg-[#D9A726] px-2.5 py-1 text-[9.5px] font-bold text-[#05291E]"
            >
              <Plus className="h-3 w-3" /> Tambah
            </button>
          </div>

          <div className="mt-2.5 rounded-2xl bg-gradient-to-br from-[#064A37] to-[#0B6E4F] px-3.5 py-3 text-white">
            <p className="text-[9.5px] text-white/75">Total Kekayaan Bersih (4 Akun)</p>
            <p className="mt-0.5 font-display text-[20px] font-bold">Rp 18.450.000</p>
          </div>

          <div className="mt-2.5 space-y-2">
            {accounts.map((acc) => (
              <div
                key={acc.name}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE6E0] bg-white px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#075C43]/10 text-[#075C43]">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-[10.5px] font-bold text-[#082E27]">{acc.name}</p>
                      {acc.primary && <Star className="h-3 w-3 fill-[#D9A726] text-[#D9A726]" />}
                    </div>
                    <p className="text-[8.5px] text-[#5C7369]">
                      {acc.type} · {acc.num}
                    </p>
                  </div>
                </div>
                <p className="whitespace-nowrap text-[10.5px] font-bold text-[#082E27]">{acc.balance}</p>
              </div>
            ))}
          </div>
        </div>

        <InteractiveBottomNav activeIndex={1} onSelect={onSelect} />
      </div>
    );
  }

  if (id === "transaction") {
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="px-3.5 pt-1">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-bold text-[#082E27]">Catat Transaksi</p>
            <span className="rounded-full bg-[#075C43]/10 px-2 py-0.5 text-[9px] font-semibold text-[#075C43]">
              Smart Kategori
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-[#E7F0EB] p-1 text-center text-[9.5px] font-semibold">
            <span className="rounded-lg bg-[#B1302F] py-1.5 text-white">Pengeluaran</span>
            <span className="py-1.5 text-[#4E635A]">Pemasukan</span>
            <span className="py-1.5 text-[#4E635A]">Pindah Saldo</span>
          </div>

          <div className="mt-3 rounded-2xl border border-[#DCE6E0] bg-white p-3">
            <p className="text-[9px] font-medium text-[#5C7369]">Nominal Transaksi</p>
            <p className="mt-0.5 font-display text-[22px] font-bold text-[#B1302F]">Rp 48.000</p>
          </div>

          <div className="mt-2.5 space-y-2 text-left">
            <div className="rounded-xl border border-[#DCE6E0] bg-white px-3 py-2">
              <p className="text-[8.5px] text-[#5C7369]">Judul / Keterangan</p>
              <p className="text-[11px] font-semibold text-[#082E27]">GoFood Ayam Geprek</p>
            </div>

            <div className="rounded-xl border border-[#D9A726]/50 bg-[#FFF9E6] px-3 py-2">
              <p className="flex items-center gap-1 text-[8.5px] font-bold text-[#8A6208]">
                <Sparkles className="h-3 w-3 text-[#D9A726]" />
                Saran Kategori Otomatis
              </p>
              <div className="mt-1 flex items-center justify-between">
                <span className="rounded-full bg-[#075C43] px-2.5 py-0.5 text-[9.5px] font-semibold text-white">
                  Makanan &amp; Minuman
                </span>
                <span className="text-[9px] font-semibold text-[#066D49]">Terpilih ✓</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#DCE6E0] bg-white px-3 py-2">
              <p className="text-[8.5px] text-[#5C7369]">Sumber Akun</p>
              <p className="text-[10.5px] font-semibold text-[#082E27]">GoPay · Saldo Rp 1.850.000</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelect(3)}
            className="mt-3 w-full rounded-xl bg-[#D9A726] py-2.5 text-center text-[11px] font-bold text-[#05291E] shadow-sm transition-colors hover:bg-[#E7BA40]"
          >
            Simpan Transaksi
          </button>
        </div>

        <InteractiveBottomNav activeIndex={2} onSelect={onSelect} />
      </div>
    );
  }

  if (id === "budget") {
    const budgets = [
      { name: "Makanan & Minuman", spent: "Rp 1,4jt", limit: "Rp 2,0jt", pct: 70, bar: "bg-[#075C43]" },
      { name: "Transportasi", spent: "Rp 450rb", limit: "Rp 750rb", pct: 60, bar: "bg-[#10A474]" },
      { name: "Tagihan & Utilitas", spent: "Rp 840rb", limit: "Rp 1,0jt", pct: 84, bar: "bg-[#D9A726]" },
    ];
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="px-3.5 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-bold text-[#082E27]">Budget &amp; Tujuan</p>
              <p className="text-[9px] text-[#5C7369]">Kontrol batas belanja bulanan</p>
            </div>
            <span className="rounded-full bg-[#066D49]/10 px-2 py-0.5 text-[9px] font-bold text-[#066D49]">
              Aman
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            {budgets.map((b) => (
              <div key={b.name} className="rounded-xl border border-[#DCE6E0] bg-white p-2.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-[#082E27]">{b.name}</span>
                  <span className="font-bold text-[#075C43]">{b.pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E5EEE9]">
                  <div className={`h-full rounded-full ${b.bar}`} style={{ width: `${b.pct}%` }} />
                </div>
                <p className="mt-1 text-[8.5px] text-[#5C7369]">
                  Terpakai {b.spent} dari {b.limit}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3">
            <p className="mb-1.5 text-[10.5px] font-bold text-[#082E27]">Tujuan Keuangan</p>
            <div className="rounded-2xl bg-gradient-to-br from-[#064A37] to-[#0B6E4F] p-3 text-white">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="flex items-center gap-1.5 font-bold">
                  <Target className="h-3.5 w-3.5 text-[#F6DE8D]" />
                  Dana Darurat
                </span>
                <span className="font-bold text-[#F6DE8D]">60%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-[60%] rounded-full bg-[#D9A726]" />
              </div>
              <p className="mt-1.5 text-[9px] text-white/80">Rp 12.000.000 dari Rp 20.000.000</p>
            </div>
          </div>
        </div>

        <InteractiveBottomNav activeIndex={3} onSelect={onSelect} />
      </div>
    );
  }

  if (id === "reports") {
    const months = [
      { m: "Apr", inc: 68, exp: 42 },
      { m: "Mei", inc: 74, exp: 48 },
      { m: "Jun", inc: 64, exp: 40 },
      { m: "Jul", inc: 82, exp: 45 },
      { m: "Agu", inc: 78, exp: 50 },
      { m: "Sep", inc: 92, exp: 38 },
    ];
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="px-3.5 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-bold text-[#082E27]">Laporan &amp; Analitik</p>
              <p className="text-[9px] text-[#5C7369]">Ringkasan otomatis 6 bulan</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#066D49]/10 px-2 py-0.5 text-[8.5px] font-semibold text-[#066D49]">
              <Cloud className="h-2.5 w-2.5" /> Sync
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#DCE6E0] bg-white p-2.5">
              <p className="text-[8.5px] text-[#5C7369]">Rasio Tabungan</p>
              <p className="mt-0.5 font-display text-lg font-bold text-[#066D49]">61%</p>
              <p className="text-[8.5px] text-[#066D49]">+8% dari bulan lalu</p>
            </div>
            <div className="rounded-xl border border-[#DCE6E0] bg-white p-2.5">
              <p className="text-[8.5px] text-[#5C7369]">Surplus Bulan Ini</p>
              <p className="mt-0.5 font-display text-lg font-bold text-[#082E27]">+Rp 7,7jt</p>
              <p className="text-[8.5px] text-[#5C7369]">Pemasukan &gt; Keluar</p>
            </div>
          </div>

          <div className="mt-2.5 rounded-2xl border border-[#DCE6E0] bg-white p-3">
            <p className="text-[10.5px] font-bold text-[#082E27]">Tren Pemasukan vs Pengeluaran</p>
            <div className="mt-2.5 flex h-28 items-end gap-2">
              {months.map((item) => (
                <div key={item.m} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <div className="flex h-full w-full items-end justify-center gap-0.5">
                    <div className="w-2 rounded-t-[2px] bg-[#075C43]" style={{ height: `${item.inc}%` }} />
                    <div className="w-2 rounded-t-[2px] bg-[#D9A726]" style={{ height: `${item.exp}%` }} />
                  </div>
                  <span className="text-[8px] font-medium text-[#5C7369]">{item.m}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#066D49]/25 bg-[#EAF6F0] px-3 py-2 text-[9px] text-[#082E27]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#066D49]" />
            <span>Data tersinkronisasi otomatis ke Android &amp; Web-APK.</span>
          </div>
        </div>

        <InteractiveBottomNav activeIndex={4} onSelect={onSelect} />
      </div>
    );
  }

  // Slide 6: Security PIN 6 Digit & Biometric
  return (
    <div className="flex h-full flex-col justify-between text-white">
      <div className="flex flex-1 flex-col items-center justify-center px-4 pt-2 text-center">
        <div className="relative h-11 w-11 overflow-hidden rounded-2xl bg-white/10 p-1.5">
          <Image src="/nusarta02.webp" alt="" fill className="object-contain p-1" sizes="44px" />
        </div>
        <p className="mt-2 font-display text-sm font-extrabold tracking-[0.22em] text-white">
          NUSARTA
        </p>
        <p className="mt-0.5 text-[10px] text-[#B7CBBF]">Masukkan PIN 6 Digit Anda</p>

        <div className="mt-3 flex items-center gap-2.5">
          {[0, 1, 2, 3, 4, 5].map((dot) => (
            <span
              key={dot}
              className={`h-2.5 w-2.5 rounded-full border ${
                dot < 4 ? "border-[#D9A726] bg-[#D9A726]" : "border-white/35 bg-transparent"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 grid w-full grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onSelect(0)}
              className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 font-display text-sm font-bold text-white transition-colors hover:bg-white/15"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onSelect(0)}
            aria-label="Buka dengan biometrik"
            className="flex h-10 items-center justify-center rounded-xl border border-[#D9A726]/35 bg-[#D9A726]/15 text-[#F6DE8D] transition-colors hover:bg-[#D9A726]/25"
          >
            <Fingerprint className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelect(0)}
            className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 font-display text-sm font-bold text-white transition-colors hover:bg-white/15"
          >
            0
          </button>
          <div className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#CFE0D7]">
            <Delete className="h-4 w-4" />
          </div>
        </div>

        <p className="mt-3 text-[9.5px] font-medium text-[#F6DE8D]">
          Lupa PIN? Verifikasi OTP &amp; buat baru
        </p>
      </div>

      <InteractiveBottomNav activeIndex={-1} onSelect={onSelect} dark />
    </div>
  );
}

export function PhoneMockup({ className = "" }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const dragStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 4500);
    return () => clearTimeout(timer);
  }, [playing, index]);

  const current = SLIDES[index];

  function goTo(next: number) {
    setIndex((next + SLIDES.length) % SLIDES.length);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragStartX.current = e.clientX;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) >= 36) {
      goTo(delta < 0 ? index + 1 : index - 1);
    }
  }

  return (
    <div role="region" aria-label={appScreens.alt} className={`${styles.phone} ${className}`}>
      <SmartphoneFrame
        statusTone={current.darkScreen ? "light" : "dark"}
        screenClassName={
          current.darkScreen
            ? "bg-gradient-to-b from-[#06241B] via-[#072C21] to-[#051B14] text-white"
            : "bg-[#F6FAF7] text-[#082E27]"
        }
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="relative h-[518px] cursor-grab touch-pan-y overflow-hidden active:cursor-grabbing"
        >
          <div
            className="flex h-full transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {SLIDES.map((slide) => (
              <div
                key={slide.id}
                className={`h-full w-full shrink-0 ${
                  slide.darkScreen
                    ? "bg-gradient-to-b from-[#06241B] via-[#072C21] to-[#051B14] text-white"
                    : "bg-[#F6FAF7] text-[#082E27]"
                }`}
              >
                <SlideContent id={slide.id} onSelect={goTo} />
              </div>
            ))}
          </div>
        </div>
      </SmartphoneFrame>

      {/* Clean minimal indicator pills seamlessly integrated below the phone (no chunky card) */}
      <div className="mt-4 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Tampilkan layar ${s.title}`}
              className={`h-2 rounded-full transition-all ${
                i === index
                  ? "w-7 bg-nusa-gold"
                  : "w-2 bg-foreground/25 hover:bg-foreground/50"
              }`}
            />
          ))}
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Jeda slide otomatis" : "Putar slide otomatis"}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:bg-muted"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="ml-0.5 h-3 w-3" />}
          </button>
        </div>
        <p className="text-xs font-semibold text-foreground">{current.title}</p>
        <p className="text-[11px] text-muted-foreground">
          Geser layar HP atau ketuk menu bawah untuk mencoba langsung
        </p>
      </div>
    </div>
  );
}
