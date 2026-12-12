"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  FileSpreadsheet,
  Home,
  Landmark,
  Loader2,
  Lock,
  LogOut,
  Moon,
  PieChart,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  Wallet,
} from "lucide-react";
import { getSupabaseUrl } from "@/lib/supabase";
import { type AppTab, useWorkspace } from "./WorkspaceContext";
import { DashboardView } from "./DashboardView";
import { AccountsView } from "./AccountsView";
import { TransactionsView } from "./TransactionsView";
import { SmartImportView } from "./SmartImportView";
import { HubTransferView } from "./HubTransferView";
import { BudgetsView, GoalsView } from "./BudgetsGoalsView";
import { ReportsView } from "./ReportsView";
import { SecurityCenterView } from "./SecurityCenterView";
import { SettingsView } from "./SettingsView";
import { AddTransactionModal } from "./AddTransactionModal";
import { AddAccountModal } from "./AddAccountModal";
import { PinLockOverlay } from "./PinLockOverlay";
import { PwaInstallButton } from "@/components/PwaInstallButton";

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: "dashboard", label: "Beranda", icon: Home },
  { id: "accounts", label: "Akun", icon: Landmark },
  { id: "transactions", label: "Transaksi", icon: Wallet },
  { id: "import", label: "Impor CSV", icon: FileSpreadsheet },
  { id: "hub", label: "Transfer & Hub", icon: ArrowLeftRight },
  { id: "budgets", label: "Budget", icon: PieChart },
  { id: "goals", label: "Tujuan", icon: Target },
  { id: "reports", label: "Laporan", icon: BarChart3 },
  { id: "security", label: "Keamanan", icon: ShieldCheck },
  { id: "settings", label: "Pengaturan", icon: Settings },
];

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: "Ringkasan Keuangan",
  accounts: "Akun Keuangan",
  transactions: "Catatan Transaksi",
  import: "Smart Impor CSV & Kategori Otomatis",
  hub: "Transfer, Penerima & Koneksi Bank",
  budgets: "Budget & Batas Pengeluaran",
  goals: "Tujuan Keuangan",
  reports: "Laporan & Analitik",
  security: "Keamanan, PIN, Biometrik & Perangkat",
  settings: "Pengaturan & Profil",
};

export function AppShell() {
  const {
    user,
    data,
    loading,
    refreshing,
    error,
    configured,
    locked,
    pinConfigured,
    pinSetupModalOpen,
    closePinSetup,
    refreshPinStatus,
    lockNow,
    unlock,
    activeTab,
    setActiveTab,
    refresh,
    signOut,
    openAddTransaction,
  } = useWorkspace();

  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const unreadCount = data.notifications.filter((n) => !n.is_read).length;

  if (!configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#05291E] p-4 text-white">
        <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#07261C]/90 p-7 shadow-2xl">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-7 w-7 shrink-0 text-nusa-goldlight" />
            <h1 className="font-display text-xl font-bold">
              Konfigurasi Supabase Diperlukan
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#CFE0D7]">
            Web App NUSARTA sudah siap terhubung ke proyek Supabase{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-nusa-goldlight">
              {getSupabaseUrl()}
            </code>
            , namun variabel publik{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-nusa-goldlight">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            belum diisi di environment build Cloudflare Workers / lokal.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#B7CBBF]">
            <li>
              Buka Dashboard Supabase → <strong>Project Settings → API</strong> dan salin{" "}
              <em>anon / publishable key</em>.
            </li>
            <li>
              Tambahkan <code className="rounded bg-black/30 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              (dan <code className="rounded bg-black/30 px-1">NEXT_PUBLIC_SUPABASE_URL</code>) di
              Cloudflare Workers Build Variables lalu redeploy.
            </li>
            <li>
              Tambahkan URL situs ini ke Supabase <strong>Authentication → URL Configuration</strong>.
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              Kembali ke Beranda
            </Link>
            <Link
              href="/download"
              className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Download APK Android
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
        <p className="text-sm text-muted-foreground">Memuat ruang kerja NUSARTA...</p>
      </div>
    );
  }

  const displayName =
    data.profile?.display_name?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ||
    user.email?.split("@")[0] ||
    "Pengguna NUSARTA";

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-nusa-deepest text-nusa-offwhite lg:flex">
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="relative h-9 w-9 overflow-hidden rounded-xl bg-white/10 p-1">
              <Image
                src="/nusarta02.webp"
                alt="NUSARTA"
                fill
                className="object-contain p-0.5"
                sizes="36px"
              />
            </div>
            <div>
              <span className="font-display text-lg font-black tracking-tight text-white">
                NUS<span className="text-nusa-goldlight">A</span>RT
                <span className="text-nusa-goldlight">A</span>
              </span>
              <p className="text-[10px] text-[#9EB8AC]">Web App · Cloud Sync</p>
            </div>
          </Link>
        </div>

        <nav aria-label="Menu aplikasi" className="flex-1 space-y-1 overflow-y-auto p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-nusa-gold font-semibold text-nusa-deepest"
                    : "text-[#CFE0D7] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-white/10 p-4">
          <div className="rounded-2xl bg-white/5 px-3.5 py-2.5">
            <p className="truncate text-xs font-semibold text-white">{displayName}</p>
            <p className="truncate text-[11px] text-[#9EB8AC]">{user.email}</p>
          </div>
          <PwaInstallButton compact />
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-[#CFE0D7] transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur sm:h-20 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Halo, {displayName}</p>
            <h1 className="truncate font-display text-lg font-bold text-foreground sm:text-xl">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {pinConfigured && (
              <button
                type="button"
                onClick={lockNow}
                aria-label="Kunci aplikasi sekarang"
                title="Kunci dengan PIN"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              aria-label="Segarkan data"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              aria-label="Notifikasi"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-nusa-gold px-1 text-[10px] font-bold text-nusa-deepest">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Ganti tema"
              disabled={!mounted}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openAddTransaction("expense")}
              className="hidden min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight sm:inline-flex sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Catat Transaksi
            </button>
          </div>
        </header>

        {/* Mobile quick tab switcher for all modules */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-border bg-card px-4 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-nusa-gold text-nusa-deepest"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-negative"
            >
              {error}
            </div>
          )}

          {activeTab === "dashboard" && <DashboardView />}
          {activeTab === "accounts" && <AccountsView />}
          {activeTab === "transactions" && <TransactionsView />}
          {activeTab === "import" && <SmartImportView />}
          {activeTab === "hub" && <HubTransferView />}
          {activeTab === "budgets" && <BudgetsView />}
          {activeTab === "goals" && <GoalsView />}
          {activeTab === "reports" && <ReportsView />}
          {activeTab === "security" && <SecurityCenterView />}
          {activeTab === "settings" && <SettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-card/95 px-2 py-2 backdrop-blur lg:hidden"
      >
        {(
          [
            { id: "dashboard", label: "Beranda", icon: Home },
            { id: "accounts", label: "Akun", icon: Landmark },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium ${
                active ? "text-brand" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => openAddTransaction("expense")}
          aria-label="Catat transaksi baru"
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-nusa-gold text-nusa-deepest shadow-lg"
        >
          <Plus className="h-6 w-6" />
        </button>

        {(
          [
            { id: "transactions", label: "Transaksi", icon: Wallet },
            { id: "security", label: "Keamanan", icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium ${
                active ? "text-brand" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <AddTransactionModal />
      <AddAccountModal />
      {locked && (
        <PinLockOverlay
          userEmail={user.email}
          onUnlocked={unlock}
          onSignOut={() => void signOut()}
        />
      )}
      {!locked && pinSetupModalOpen && (
        <PinLockOverlay
          initialMode="setup"
          userEmail={user.email}
          allowSignOut={false}
          onUnlocked={() => {
            refreshPinStatus();
            closePinSetup();
          }}
          onCancel={closePinSetup}
        />
      )}
    </div>
  );
}
