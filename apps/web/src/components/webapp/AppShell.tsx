"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Calculator,
  Calendar,
  CalendarClock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gem,
  HelpCircle,
  Home,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Moon,
  Percent,
  PieChart,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Target,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { flushOfflineQueue, loadOfflineQueue } from "@/lib/offline-queue";
import { resolveProfileAvatarUrl, resolveProfileUsername } from "@/lib/finance-api";
import {
  loadReminderPrefs,
  saveReminderPrefs,
  sendBrowserReminderNotification,
  shouldTriggerDailyReminder,
} from "@/lib/reminder-engine";
import { getSupabaseClient, getSupabaseUrl } from "@/lib/supabase";
import { type AppTab, useWorkspace } from "./WorkspaceContext";
import { DashboardView } from "./DashboardView";
import { AccountsView } from "./AccountsView";
import { TransactionsView } from "./TransactionsView";
import { WealthAssetsView } from "./WealthAssetsView";
import { CalendarView } from "./CalendarView";
import { DebtsBillsView } from "./DebtsBillsView";
import { BusinessSharedView } from "./BusinessSharedView";
import { AccountingView } from "./AccountingView";
import { TaxCenterView } from "./TaxCenterView";
import { CalculatorsView } from "./CalculatorsView";
import { SmartImportView } from "./SmartImportView";
import { HubTransferView } from "./HubTransferView";
import { BudgetsView, GoalsView } from "./BudgetsGoalsView";
import { ReportsView } from "./ReportsView";
import { SecurityCenterView } from "./SecurityCenterView";
import { SettingsView } from "./SettingsView";
import { AddTransactionModal } from "./AddTransactionModal";
import { AddAccountModal } from "./AddAccountModal";
import { PinLockOverlay } from "./PinLockOverlay";
import { NotificationPopover } from "./NotificationPopover";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { GlobalLocaleSwitcher } from "./GlobalLocaleSwitcher";
import { AutoTranslateBoundary } from "./AutoTranslateBoundary";
import { OnboardingTourModal } from "./OnboardingTourModal";
import { WorkspaceChatBot } from "./WorkspaceChatBot";
import { WorkspaceSplashScreen } from "./WorkspaceSplashScreen";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { PwaInstallButton } from "@/components/PwaInstallButton";

const NAV_GROUPS: Array<{
  group: string;
  items: Array<{ id: AppTab; label: string; icon: typeof Home }>;
}> = [
  {
    group: "GLOBAL",
    items: [
      { id: "dashboard", label: "Dashboard", icon: Home },
      { id: "transactions", label: "Transaksi", icon: Wallet },
      { id: "accounts", label: "Rekening & Akun", icon: Landmark },
      { id: "reports", label: "Laporan Keuangan", icon: BarChart3 },
    ],
  },
  {
    group: "PERSONAL",
    items: [
      { id: "budgets", label: "Budget", icon: PieChart },
      { id: "goals", label: "Tujuan Tabungan", icon: Target },
      { id: "wealth", label: "Aset & Net Worth", icon: Gem },
      { id: "debts", label: "Hutang & Piutang", icon: CalendarClock },
      { id: "calendar", label: "Kalender Arus Kas", icon: Calendar },
    ],
  },
  {
    group: "FAMILY & BUSINESS",
    items: [
      { id: "business", label: "Bisnis & Keluarga", icon: Store },
      { id: "calculators", label: "Kalkulator & Kurs FX", icon: Calculator },
      { id: "import", label: "Impor & Scan Struk", icon: FileSpreadsheet },
    ],
  },
  {
    group: "ACCOUNTING",
    items: [{ id: "accounting", label: "Akuntansi & Buku Besar", icon: Scale }],
  },
  {
    group: "TAX",
    items: [{ id: "tax", label: "Pajak (PPN & PPh)", icon: Percent }],
  },
  {
    group: "INTEGRATION",
    items: [{ id: "hub", label: "NUSARTA Connect", icon: ArrowLeftRight }],
  },
  {
    group: "GOVERNANCE",
    items: [
      { id: "security", label: "Keamanan & Audit", icon: ShieldCheck },
      { id: "settings", label: "Pengaturan & Akun", icon: Settings },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: "Ringkasan Keuangan",
  accounts: "Akun Keuangan",
  transactions: "Catatan Transaksi",
  wealth: "Aset, Investasi & Kekayaan Bersih",
  calendar: "Kalender Arus Kas Bulanan",
  debts: "Hutang, Piutang & Tagihan Rutin",
  business: "Mode Usaha UMKM & Dompet Bersama",
  accounting: "Akuntansi Double-Entry, Buku Besar & Neraca",
  tax: "Manajemen Pajak (PPN, PPh & Faktur)",
  calculators: "Kalkulator Lengkap & Kurs Online",
  import: "Impor CSV, Struk & Notifikasi Bank",
  hub: "Transfer, Penerima & Koneksi Bank",
  budgets: "Budget & Batas Pengeluaran",
  goals: "Tujuan Keuangan",
  reports: "Laporan, Analitik & Ekspor PDF",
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
    privacyShieldActive,
    pinConfigured,
    pinSetupModalOpen,
    closePinSetup,
    refreshPinStatus,
    lockNow,
    unlock,
    hideBalance,
    setHideBalance,
    activeTab,
    setActiveTab,
    refresh,
    signOut,
    openAddTransaction,
    openTour,
    localePrefs,
    uiStrings,
  } = useWorkspace();

  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [splashHold, setSplashHold] = useState(true);
  const [splashMode, setSplashMode] = useState<"splash" | "refresh">("splash");
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const SESSION_BOOT_FLAG = "nusarta_workspace_booted_v1";
    let alreadyBooted = false;
    try {
      alreadyBooted = window.sessionStorage.getItem(SESSION_BOOT_FLAG) === "1";
    } catch {
      alreadyBooted = false;
    }
    setSplashMode(alreadyBooted ? "refresh" : "splash");
    const duration = alreadyBooted ? 550 : 1500;
    const timer = window.setTimeout(() => {
      setSplashHold(false);
      try {
        window.sessionStorage.setItem(SESSION_BOOT_FLAG, "1");
      } catch {
        /* ignore storage quota */
      }
    }, duration);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateQueueCount = () => {
      const uid = user?.id;
      const items = loadOfflineQueue();
      setPendingOfflineCount(uid ? items.filter((i) => i.userId === uid).length : items.length);
    };
    const syncNow = async () => {
      const client = getSupabaseClient();
      if (!client || !user || !navigator.onLine) return;
      const items = loadOfflineQueue().filter((i) => i.userId === user.id);
      if (items.length === 0) return;
      setSyncingOffline(true);
      try {
        const res = await flushOfflineQueue(client, user.id);
        setPendingOfflineCount(res.remaining);
        if (res.synced > 0) await refresh();
      } finally {
        setSyncingOffline(false);
      }
    };
    const onOnline = () => {
      setIsOffline(false);
      void syncNow();
    };
    const onOffline = () => setIsOffline(true);

    setIsOffline(!navigator.onLine);
    updateQueueCount();
    if (navigator.onLine) void syncNow();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("nusarta-offline-queue-updated", updateQueueCount);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("nusarta-offline-queue-updated", updateQueueCount);
    };
  }, [user, refresh]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Handle PWA Home Screen / iOS Shortcuts deep-link actions (/app?action=...)
  useEffect(() => {
    if (loading || !user || splashHold) return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (!action) return;
    if (action === "add-expense") openAddTransaction("expense");
    else if (action === "add-income") openAddTransaction("income");
    else if (action === "scan") setActiveTab("import");
    else if (action === "fx") setActiveTab("calculators");
    else if (action === "debts") setActiveTab("debts");
    window.history.replaceState({}, "", "/app");
  }, [loading, user, splashHold, openAddTransaction, setActiveTab]);

  // Handle gentle daily transaction reminder notification if enabled by user
  useEffect(() => {
    if (loading || !user || splashHold) return;
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const todayTxCount = data.transactions.filter((tx) => {
      const d = new Date(tx.occurred_at);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` === todayKey;
    }).length;
    const prefs = loadReminderPrefs();
    if (shouldTriggerDailyReminder(prefs, todayTxCount, now)) {
      const sent = sendBrowserReminderNotification(
        "Pengingat Harian NUSARTA",
        "Belum ada transaksi tercatat hari ini. Luangkan 10 detik untuk mencatat pengeluaranmu!",
      );
      if (sent) {
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
          now.getDate(),
        ).padStart(2, "0")}`;
        saveReminderPrefs({ lastDailyNotifiedDate: todayIso });
      }
    }
  }, [loading, user, splashHold, data.transactions]);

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

  if (loading || !user || splashHold) {
    return <WorkspaceSplashScreen mode={splashMode} />;
  }

  const displayName =
    data.profile?.display_name?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ||
    user.email?.split("@")[0] ||
    "Pengguna NUSARTA";
  const avatarUrl = resolveProfileAvatarUrl(getSupabaseClient(), data.profile, user);
  const usernameHandle = resolveProfileUsername(data.profile, user);
  const userInitials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "NU";

  const hour = new Date().getHours();
  const timeGreeting =
    hour < 12
      ? uiStrings.greetingMorning
      : hour < 18
        ? uiStrings.greetingAfternoon
        : uiStrings.greetingEvening;

  const onboardingDoneCount =
    (data.accounts.some((a) => !a.is_archived) ? 1 : 0) +
    (data.transactions.length > 0 ? 1 : 0) +
    (pinConfigured ? 1 : 0);

  return (
    <AutoTranslateBoundary language={localePrefs.language} currency={localePrefs.currency}>
    <div className="nusarta-enterprise nusarta-app-shell flex w-full overflow-x-clip bg-background text-foreground">
      {/* Desktop Enterprise Navy Sidebar — permanently fixed so it never scrolls with page content */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-navy-800/90 bg-navy-900 text-slate-100 lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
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
              <p className="text-[10px] font-medium text-slate-300">Enterprise Finance</p>
            </div>
          </Link>
        </div>

        <div className="border-b border-white/10 p-3">
          <WorkspaceSwitcher />
        </div>

        <nav aria-label="Menu aplikasi" className="flex-1 space-y-4 overflow-y-auto px-3 py-3.5">
          {NAV_GROUPS.map((section) => (
            <div key={section.group}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {section.group}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-nusa-gold font-bold text-navy-950 shadow-xs"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{uiStrings.nav[item.id] ?? item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3.5">
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className="flex w-full items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-2 text-left transition-colors hover:bg-white/10"
            data-no-translate="true"
            title="Buka Akun & Profil Saya"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-nusa-gold/40 bg-nusa-gold/20 font-display text-xs font-bold text-nusa-goldlight">
              {avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                userInitials
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-white">{displayName}</span>
              <span className="block truncate font-mono text-[10px] text-nusa-goldlight">
                @{usernameHandle}
              </span>
            </span>
          </button>
          <PwaInstallButton compact />
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {uiStrings.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content — offset by fixed desktop sidebar width */}
      <div className="flex min-w-0 max-w-full flex-1 flex-col overflow-x-clip pb-24 lg:pl-64 lg:pb-0">
        <header className="nusarta-safe-top sticky top-0 z-30 select-none border-b border-navy-800/80 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 px-3.5 pb-3 text-white shadow-md sm:px-6 sm:py-3 lg:px-8">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-white/10 p-1 sm:h-10 sm:w-10 lg:hidden">
                <Image
                  src="/nusarta02.webp"
                  alt="NUSARTA"
                  fill
                  className="object-contain p-0.5"
                  sizes="40px"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-extrabold tracking-tight text-white sm:text-lg">
                  {activeTab === "dashboard" ? (
                    <>
                      <span>{uiStrings.hello}, </span>
                      <span data-no-translate="true">{displayName}</span>
                    </>
                  ) : (
                    uiStrings.nav[activeTab] || TAB_TITLES[activeTab]
                  )}
                </p>
                <p className="truncate text-[11px] text-[#CFE0D7] sm:text-xs">
                  {activeTab === "dashboard"
                    ? `${timeGreeting} ${uiStrings.slogan}`
                    : `NUSARTA · ${uiStrings.slogan}`}
                </p>
              </div>
            </div>

            <div data-tour="header-controls" className="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                data-tour="header-search"
                onClick={() => setSearchOpen(true)}
                aria-label="Pencarian cepat"
                title="Cari cepat (Ctrl+K)"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-medium text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white sm:inline-flex"
              >
                <Search className="h-4 w-4" />
                <span className="hidden md:inline">{uiStrings.search}</span>
                <kbd className="hidden rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-[#B7CBBF] md:inline">
                  Ctrl+K
                </kbd>
              </button>

              <GlobalLocaleSwitcher />

              <button
                type="button"
                onClick={openTour}
                aria-label="Tutorial & Panduan"
                title="Tutorial & Panduan"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white"
              >
                <HelpCircle className="h-4 w-4" />
                {onboardingDoneCount < 3 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-nusa-goldlight ring-2 ring-[#063E30]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setHideBalance(!hideBalance)}
                aria-label={hideBalance ? "Tampilkan semua saldo" : "Sembunyikan semua saldo"}
                title={hideBalance ? "Tampilkan saldo" : "Sembunyikan saldo (Mode Privasi)"}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white"
              >
                {hideBalance ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>

              {pinConfigured && (
                <button
                  type="button"
                  onClick={lockNow}
                  aria-label="Kunci aplikasi sekarang"
                  title="Kunci dengan PIN"
                  className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white sm:inline-flex"
                >
                  <Lock className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                aria-label="Segarkan data"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white disabled:opacity-50 sm:inline-flex"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>

              <NotificationPopover />

              <button
                type="button"
                aria-label="Ganti tema"
                disabled={!mounted}
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white sm:inline-flex"
              >
                {mounted && resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                data-tour="header-add-tx"
                onClick={() => openAddTransaction("expense")}
                className="hidden min-h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest transition-colors hover:bg-nusa-goldlight sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                {uiStrings.add}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("settings")}
                aria-label="Akun & Profil Saya"
                title={`${displayName} (@${usernameHandle})`}
                data-no-translate="true"
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 text-xs font-bold transition-transform active:scale-95 lg:hidden ${
                  activeTab === "settings"
                    ? "border-nusa-goldlight bg-nusa-gold text-nusa-deepest"
                    : "border-nusa-gold/60 bg-nusa-gold/20 text-nusa-goldlight hover:border-nusa-goldlight"
                }`}
              >
                {avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                ) : (
                  userInitials
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Workspace & quick tab switcher for all modules */}
        <div className="flex items-center justify-between gap-2 border-b border-navy-800/50 bg-navy-900 px-3.5 py-2 text-white lg:hidden">
          <WorkspaceSwitcher compact />
          <span className="truncate text-[10px] font-medium text-slate-300">
            Your Money · Business · Control
          </span>
        </div>
        <div className="no-scrollbar flex select-none gap-1.5 overflow-x-auto border-b border-border/70 bg-card/95 px-3.5 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-navy-900 text-white shadow-xs dark:bg-nusa-gold dark:text-navy-950"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {uiStrings.nav[item.id] ?? item.label}
              </button>
            );
          })}
        </div>

        <main className="nusarta-safe-x mx-auto w-full max-w-6xl flex-1 pb-24 pt-4 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
          {(isOffline || pendingOfflineCount > 0) && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <span className="flex items-center gap-2 font-medium">
                <WifiOff className="h-4 w-4 shrink-0" />
                {isOffline
                  ? `Mode offline${pendingOfflineCount > 0 ? ` · ${pendingOfflineCount} transaksi menunggu sinkron` : " · Transaksi disimpan di perangkat"}`
                  : `${pendingOfflineCount} transaksi offline siap disinkronkan`}
              </span>
              {!isOffline && pendingOfflineCount > 0 && (
                <button
                  type="button"
                  disabled={syncingOffline}
                  onClick={async () => {
                    const client = getSupabaseClient();
                    if (!client || !user) return;
                    setSyncingOffline(true);
                    try {
                      const res = await flushOfflineQueue(client, user.id);
                      setPendingOfflineCount(res.remaining);
                      if (res.synced > 0) await refresh();
                    } finally {
                      setSyncingOffline(false);
                    }
                  }}
                  className="rounded-lg bg-amber-600 px-3 py-1 font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {syncingOffline ? "Menyinkronkan..." : "Sinkronkan"}
                </button>
              )}
            </div>
          )}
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
          {activeTab === "wealth" && <WealthAssetsView />}
          {activeTab === "calendar" && <CalendarView />}
          {activeTab === "debts" && <DebtsBillsView />}
          {activeTab === "business" && <BusinessSharedView />}
          {activeTab === "accounting" && <AccountingView />}
          {activeTab === "tax" && <TaxCenterView />}
          {activeTab === "calculators" && <CalculatorsView />}
          {activeTab === "import" && <SmartImportView />}
          {activeTab === "hub" && <HubTransferView />}
          {activeTab === "budgets" && <BudgetsView />}
          {activeTab === "goals" && <GoalsView />}
          {activeTab === "reports" && <ReportsView />}
          {activeTab === "security" && <SecurityCenterView />}
          {activeTab === "settings" && <SettingsView />}
        </main>
      </div>

      {/* Native APK / iOS App Bottom Nav (Beranda | Transaksi | + | Akun | Menu) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="nusarta-safe-bottom nusarta-safe-x fixed inset-x-0 bottom-0 z-40 grid select-none grid-cols-5 items-end border-t border-border/80 bg-white/95 pt-1.5 shadow-[0_-6px_22px_rgba(0,0,0,0.08)] backdrop-blur-md dark:bg-card/95 lg:hidden"
      >
        {(
          [
            { id: "dashboard", label: uiStrings.nav.dashboard, icon: Home },
            { id: "transactions", label: uiStrings.nav.transactions, icon: ArrowLeftRight },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && !mobileMenuOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setActiveTab(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-semibold transition-colors ${
                active
                  ? "text-[#06523C] dark:text-[#86DDB0]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className={`inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-[#06523C]/12 dark:bg-[#86DDB0]/15" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        {/* Raised Center Gold '+' Action Button matching native NUSARTA APK */}
        <div className="flex flex-col items-center justify-center pb-0.5">
          <button
            type="button"
            aria-label="Catat transaksi baru"
            onClick={() => {
              setMobileMenuOpen(false);
              openAddTransaction("expense");
            }}
            className="-mt-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-[#F1C75B] to-[#D4AF37] text-[#031D16] shadow-lg transition-transform active:scale-95 dark:border-card"
          >
            <Plus className="h-6 w-6 stroke-[2.75]" />
          </button>
          <span className="mt-0.5 text-[10px] font-bold text-[#06523C] dark:text-nusa-goldlight">
            {uiStrings.add}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setActiveTab("accounts");
          }}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-semibold transition-colors ${
            activeTab === "accounts" && !mobileMenuOpen
              ? "text-[#06523C] dark:text-[#86DDB0]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span
            className={`inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
              activeTab === "accounts" && !mobileMenuOpen
                ? "bg-[#06523C]/12 dark:bg-[#86DDB0]/15"
                : ""
            }`}
          >
            <Wallet className="h-4 w-4" />
          </span>
          <span className="truncate">{uiStrings.nav.accounts}</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-semibold transition-colors ${
            mobileMenuOpen
              ? "text-[#06523C] dark:text-[#86DDB0]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span
            className={`inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
              mobileMenuOpen ? "bg-[#06523C]/12 dark:bg-[#86DDB0]/15" : ""
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </span>
          <span className="truncate">{uiStrings.more}</span>
        </button>
      </nav>

      {/* Native Mobile App Launcher Bottom Sheet ("Semua Fitur") */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Semua Menu NUSARTA"
          className="fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="nusarta-safe-bottom max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-card px-4 pb-5 pt-3 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-foreground">
                  Semua Fitur NUSARTA
                </p>
                <p className="truncate text-xs text-muted-foreground" data-no-translate="true">
                  {displayName} · {user.email}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Categorized Enterprise Feature Grid */}
            <div className="space-y-4">
              {NAV_GROUPS.map((section) => (
                <div key={section.group}>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {section.group}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-colors ${
                            active
                              ? "border-navy-900 bg-navy-900 text-white dark:border-nusa-gold dark:bg-nusa-gold dark:text-navy-950"
                              : "border-border bg-background text-foreground hover:border-navy-700/50"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                          <span className="line-clamp-1 text-[11px] font-semibold">
                            {uiStrings.nav[item.id] ?? item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick App Utility Controls */}
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2.5 text-xs font-semibold text-foreground"
              >
                <Search className="h-3.5 w-3.5 text-brand" />
                {uiStrings.search}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2.5 text-xs font-semibold text-foreground"
              >
                {mounted && resolvedTheme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-nusa-gold" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-brand" />
                )}
                Ganti Tema
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void refresh();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2.5 text-xs font-semibold text-foreground"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-brand ${refreshing ? "animate-spin" : ""}`} />
                Segarkan Data
              </button>
              {pinConfigured ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    lockNow();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2.5 text-xs font-semibold text-foreground"
                >
                  <Lock className="h-3.5 w-3.5 text-nusa-gold" />
                  Kunci PIN
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openTour();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2.5 text-xs font-semibold text-foreground"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-brand" />
                  Panduan
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2">
              <PwaInstallButton />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 py-2.5 text-xs font-bold text-negative"
              >
                <LogOut className="h-3.5 w-3.5" />
                {uiStrings.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      <AddTransactionModal />
      <AddAccountModal />
      <OnboardingTourModal />
      <WorkspaceChatBot />
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {privacyShieldActive && !locked && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#04241B]/85 text-white backdrop-blur-xl transition-opacity"
        >
          <ShieldCheck className="h-12 w-12 text-nusa-goldlight" />
          <p className="mt-3 font-display text-lg font-bold">Saldo Disembunyikan</p>
          <p className="mt-1 text-xs text-[#CFE0D7]">
            Kembali ke halaman ini untuk melihat saldo.
          </p>
        </div>
      )}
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
    </AutoTranslateBoundary>
  );
}
