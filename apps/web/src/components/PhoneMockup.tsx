import Image from "next/image";
import { appScreens } from "@/lib/data";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Home,
  PieChart,
  Plus,
  Target,
  User,
  Wallet,
} from "lucide-react";
import { SmartphoneFrame } from "./SmartphoneFrame";
import styles from "./PhoneMockup.module.css";

const transactions = [
  { name: "Gaji Bulanan", sub: "Bank BCA · Hari ini", amount: "Rp 5.200.000", positive: true },
  { name: "Kopi Kenangan", sub: "GoPay · Kemarin", amount: "Rp 75.000", positive: false },
  { name: "Listrik & Air", sub: "Mandiri · 10 Sep", amount: "Rp 250.000", positive: false },
];
const bars = [38, 56, 44, 72, 52, 90, 66];
const days = ["S", "S", "R", "K", "J", "S", "M"];

export function PhoneMockup({ className = "" }: { className?: string }) {
  return (
    <div role="img" aria-label={appScreens.alt} className={`${styles.phone} ${className}`}>
      <SmartphoneFrame
        statusTone="dark"
        screenClassName="bg-[#F6FAF7] text-[#082E27]"
      >
        <div aria-hidden="true" className="px-3.5 pb-1 pt-1">
          {/* App Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative h-7 w-7 overflow-hidden rounded-lg bg-[#075C43]/10 p-1">
                <Image
                  src="/nusarta02.webp"
                  alt=""
                  fill
                  className="object-contain p-0.5"
                  sizes="28px"
                />
              </div>
              <div>
                <p className="text-[10px] leading-tight text-[#4E635A]">Halo, Selamat Pagi</p>
                <p className="text-xs font-bold leading-tight text-[#082E27]">Nusantara User</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D6E2DB] bg-white text-[#075C43]">
                <Bell className="h-3.5 w-3.5" />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#D9A726]" />
              </span>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#075C43]/10 text-[#075C43]">
                <User className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          {/* Deep Emerald Balance Card (matching Flutter app) */}
          <div className="mt-3 rounded-2xl bg-gradient-to-br from-[#064A37] via-[#075C43] to-[#0B6E4F] p-3.5 text-white shadow-md shadow-[#064A37]/20">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-medium text-white/80">Total Saldo Aktif</p>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-semibold text-[#F6DE8D]">
                3 Akun
              </span>
            </div>
            <p className="mt-1 font-display text-[22px] font-bold tracking-tight text-white">
              Rp 8.450.000
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5">
                <p className="flex items-center gap-1 text-[9px] text-white/75">
                  <ArrowDownLeft className="h-3 w-3 text-[#7ADFA8]" />
                  Pemasukan
                </p>
                <p className="text-[11px] font-semibold text-[#7ADFA8]">Rp 6,2jt</p>
              </div>
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5">
                <p className="flex items-center gap-1 text-[9px] text-white/75">
                  <ArrowUpRight className="h-3 w-3 text-[#FFB4AE]" />
                  Pengeluaran
                </p>
                <p className="text-[11px] font-semibold text-[#FFB4AE]">Rp 3,1jt</p>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: "Catat", icon: Plus, tint: "bg-[#075C43]/10 text-[#075C43]" },
              { label: "Pindah", icon: ArrowLeftRight, tint: "bg-[#D9A726]/15 text-[#9C720A]" },
              { label: "Tujuan", icon: Target, tint: "bg-[#075C43]/10 text-[#075C43]" },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <div
                  key={act.label}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#DCE6E0] bg-white py-1.5"
                >
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${act.tint}`}>
                    <Icon className="h-3 w-3" />
                  </span>
                  <span className="text-[9px] font-semibold text-[#082E27]">{act.label}</span>
                </div>
              );
            })}
          </div>

          {/* Cashflow Chart */}
          <div className="mt-2.5 rounded-2xl border border-[#DCE6E0] bg-white p-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-[#082E27]">Arus Kas Mingguan</p>
              <span className="rounded-full bg-[#066D49]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#066D49]">
                +50% Hemat
              </span>
            </div>
            <div className="mt-2 flex h-14 items-end gap-1.5">
              {bars.map((height, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <div className="flex h-full w-full items-end">
                    <div
                      className={`w-full rounded-t-[4px] ${i === 5 ? "bg-[#D9A726]" : "bg-[#075C43]/75"}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-medium text-[#6C8278]">{days[i]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="mt-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-bold text-[#082E27]">Transaksi Terbaru</p>
              <span className="text-[9px] font-semibold text-[#075C43]">Lihat Semua</span>
            </div>
            <div className="space-y-1.5">
              {transactions.map((item) => {
                const Icon = item.positive ? ArrowDownLeft : ArrowUpRight;
                return (
                  <div
                    key={item.name}
                    className="flex items-center gap-2 rounded-xl border border-[#E3ECE7] bg-white px-2.5 py-1.5"
                  >
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                        item.positive
                          ? "bg-[#066D49]/10 text-[#066D49]"
                          : "bg-[#B1302F]/10 text-[#B1302F]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-semibold leading-tight text-[#082E27]">
                        {item.name}
                      </p>
                      <p className="truncate text-[8.5px] text-[#5C7369]">{item.sub}</p>
                    </div>
                    <span
                      className={`whitespace-nowrap text-[10px] font-bold ${
                        item.positive ? "text-[#066D49]" : "text-[#B1302F]"
                      }`}
                    >
                      {item.positive ? "+" : "−"} {item.amount}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Material 3 Bottom Navigation Bar */}
          <div className="mt-3 flex items-center justify-between border-t border-[#DCE6E0] px-2 pt-2 text-[#6B8177]">
            <span className="inline-flex h-7 w-10 items-center justify-center rounded-full bg-[#075C43]/12 text-[#075C43]">
              <Home className="h-3.5 w-3.5" />
            </span>
            <Wallet className="h-3.5 w-3.5" />
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D9A726] text-[#05291E] shadow-sm">
              <Plus className="h-4 w-4 stroke-[2.5]" />
            </span>
            <PieChart className="h-3.5 w-3.5" />
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </SmartphoneFrame>
    </div>
  );
}
