"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarRange,
  Eye,
  EyeOff,
  Filter,
  Landmark,
  Link2,
  Lock,
  PieChart,
  Plus,
  Smartphone,
  Star,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatCompactIdr, formatDateId, formatIdr } from "@/lib/finance-api";
import {
  computeEnterpriseDashboardMetrics,
  type DashboardFilterState,
  type DashboardPeriodPreset,
} from "@/lib/enterprise-dashboard";
import {
  getFxRatesSnapshot,
  refreshLiveFxRates,
  type FxRateTable,
} from "@/lib/fx-rates";
import { getBcp47Locale } from "@/lib/global-locale";
import {
  computeFinancialHealthScore,
  computeMonthEndForecast,
} from "@/lib/insights-engine";
import { computeBudgetAlerts, computeMonthlyInsight } from "@/lib/smart-features";
import { DueRecurringBanner } from "./DueRecurringBanner";
import { InstitutionBadge } from "./InstitutionBadge";
import { QuickTemplatesBar } from "./QuickTemplatesBar";
import { useWorkspace } from "./WorkspaceContext";

export function DashboardView() {
  const {
    data,
    hideBalance,
    setHideBalance,
    setActiveTab,
    openAddTransaction,
    openAddAccount,
    pinConfigured,
    openPinSetup,
    openTour,
    localePrefs,
    activeWorkspace,
    workspaces,
  } = useWorkspace();
  const [pinBannerDismissed, setPinBannerDismissed] = useState(false);
  const [fxRates, setFxRates] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [dashFilter, setDashFilter] = useState<DashboardFilterState>({
    preset: "month",
    customFrom: "",
    customTo: "",
    accountId: "all",
  });

  useEffect(() => {
    void refreshLiveFxRates().then(setFxRates);
  }, []);

  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => !a.is_archived),
    [data.accounts],
  );
  const enterpriseMetrics = useMemo(
    () =>
      computeEnterpriseDashboardMetrics({
        accounts: data.accounts,
        transactions: data.transactions,
        categories: data.categories,
        filter: dashFilter,
        displayCurrency: localePrefs.currency,
        fxRates,
      }),
    [data.accounts, data.transactions, data.categories, dashFilter, localePrefs.currency, fxRates],
  );
  const totalBalance = enterpriseMetrics.totalBalance;

  const accountMap = useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a])),
    [data.accounts],
  );
  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const institutionMap = useMemo(
    () => new Map(data.institutions.map((i) => [i.id, i])),
    [data.institutions],
  );

  const { monthIncome, monthExpense, monthlySeries } = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    let income = 0;
    let expense = 0;

    // 6-month trend buckets
    const buckets: Array<{
      key: string;
      label: string;
      income: number;
      expense: number;
    }> = [];
    const displayLocale = getBcp47Locale(localePrefs.language, localePrefs.country);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(curYear, curMonth - i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleDateString(displayLocale, { month: "short" }),
        income: 0,
        expense: 0,
      });
    }
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    for (const tx of data.transactions) {
      const d = new Date(tx.occurred_at);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() === curYear && d.getMonth() === curMonth) {
        if (tx.kind === "income") income += tx.amount;
        if (tx.kind === "expense") expense += tx.amount;
      }
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        if (tx.kind === "income") bucket.income += tx.amount;
        if (tx.kind === "expense") bucket.expense += tx.amount;
      }
    }

    return { monthIncome: income, monthExpense: expense, monthlySeries: buckets };
  }, [data.transactions, localePrefs.language, localePrefs.country]);

  const maxBucketValue = Math.max(
    1,
    ...monthlySeries.flatMap((b) => [b.income, b.expense]),
  );

  const recentTransactions = data.transactions.slice(0, 6);
  const activeGoals = data.goals.filter((g) => !g.is_archived).slice(0, 3);
  const budgetAlerts = useMemo(
    () => computeBudgetAlerts(data.budgets, data.transactions, data.categories),
    [data.budgets, data.transactions, data.categories],
  );
  const monthlyInsight = useMemo(
    () => computeMonthlyInsight(data.transactions, data.categories),
    [data.transactions, data.categories],
  );
  const health = useMemo(
    () =>
      computeFinancialHealthScore({
        monthIncome,
        monthExpense,
        totalLiquidBalance: totalBalance,
        budgets: data.budgets,
        transactions: data.transactions,
        pinConfigured,
      }),
    [monthIncome, monthExpense, totalBalance, data.budgets, data.transactions, pinConfigured],
  );
  const forecast = useMemo(
    () => computeMonthEndForecast(data.transactions, totalBalance),
    [data.transactions, totalBalance],
  );
  const masked = (val: string) =>
    hideBalance ? `${localePrefs.currency === "IDR" ? "Rp" : localePrefs.currency} ••••••••` : val;

  const onboardingDoneCount =
    (activeAccounts.length > 0 ? 1 : 0) +
    (data.transactions.length > 0 ? 1 : 0) +
    (pinConfigured ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Workspace & Period Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#052D22] text-nusa-goldlight dark:bg-[#0A4736]">
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-foreground" data-no-translate="true">
                {activeWorkspace ? activeWorkspace.name : `Konsolidasi (${workspaces.length} Ruang Kerja)`}
              </p>
              <p className="text-xs text-muted-foreground">
                Periode: <strong className="text-foreground">{enterpriseMetrics.range.label}</strong> ·{" "}
                {enterpriseMetrics.transactionCount} transaksi
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "today", label: "Hari Ini" },
                { id: "week", label: "7 Hari" },
                { id: "month", label: "Bulan Ini" },
                { id: "year", label: "Tahun Ini" },
                { id: "custom", label: "Custom" },
              ] as Array<{ id: DashboardPeriodPreset; label: string }>
            ).map((p) => {
              const active = dashFilter.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDashFilter((prev) => ({ ...prev, preset: p.id }))}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#052D22] text-white dark:bg-nusa-gold dark:text-[#031D16]"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <label htmlFor="dash-account-filter" className="font-semibold">
              Rekening:
            </label>
          </div>
          <select
            id="dash-account-filter"
            value={dashFilter.accountId}
            onChange={(e) =>
              setDashFilter((prev) => ({ ...prev, accountId: e.target.value }))
            }
            className="min-h-8 rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground"
          >
            <option value="all">Semua Rekening ({activeAccounts.length})</option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.display_name || acc.name} ({acc.currency_code})
              </option>
            ))}
          </select>

          {dashFilter.preset === "custom" && (
            <div className="grid w-full grid-cols-1 gap-2 pt-1 text-xs sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-1.5 sm:pt-0">
              <div className="flex items-center gap-1.5">
                <CalendarRange className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="shrink-0 font-semibold text-muted-foreground sm:hidden">Dari:</span>
                <input
                  type="date"
                  aria-label="Tanggal mulai"
                  value={dashFilter.customFrom}
                  onChange={(e) =>
                    setDashFilter((prev) => ({ ...prev, customFrom: e.target.value }))
                  }
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground sm:min-h-8 sm:w-auto sm:px-2 sm:py-1"
                />
              </div>
              <span className="hidden text-muted-foreground sm:inline">s/d</span>
              <div className="flex items-center gap-1.5">
                <CalendarRange className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:hidden" />
                <span className="shrink-0 font-semibold text-muted-foreground sm:hidden">Sampai:</span>
                <input
                  type="date"
                  aria-label="Tanggal akhir"
                  value={dashFilter.customTo}
                  onChange={(e) =>
                    setDashFilter((prev) => ({ ...prev, customTo: e.target.value }))
                  }
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground sm:min-h-8 sm:w-auto sm:px-2 sm:py-1"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {onboardingDoneCount < 3 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-brand/25 bg-card px-4 py-3 shadow-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
              <BookOpen className="h-4 w-4" />
            </span>
            <p className="truncate text-xs font-bold text-foreground">
              Panduan Singkat ({onboardingDoneCount}/3 selesai)
            </p>
          </div>
          <button
            type="button"
            onClick={openTour}
            className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-1.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            Mulai Panduan
          </button>
        </div>
      )}

      <DueRecurringBanner />

      {!pinConfigured && !pinBannerDismissed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-nusa-gold/35 bg-nusa-gold/10 px-4 py-3.5 text-sm">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-nusa-gold/20 text-nusa-gold">
              <Lock className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-foreground">
                Amankan NUSARTA dengan PIN 6 Digit
              </p>
              <p className="text-xs text-muted-foreground">
                Kunci saldo dan transaksimu saat tidak aktif. Jika lupa PIN nanti, reset tetap mudah
                lewat kata sandi atau kode OTP email.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openPinSetup}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              Buat PIN Sekarang
            </button>
            <button
              type="button"
              onClick={() => setPinBannerDismissed(true)}
              className="inline-flex min-h-9 items-center rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      )}

      {/* Real-time Budget 80% / 100% Warnings & Monthly Smart Insight */}
      {(budgetAlerts.length > 0 || monthlyInsight.currentMonthExpense > 0) && (
        <div className="space-y-3">
          {budgetAlerts.slice(0, 2).map((alert) => (
            <div
              key={alert.budgetId}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                alert.level === "exceeded"
                  ? "border-red-500/35 bg-red-500/10 text-negative"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <p className="font-medium">
                  <strong>
                    {alert.level === "exceeded"
                      ? `Budget ${alert.categoryName} Melebihi Batas (${alert.percent}%)`
                      : `Budget ${alert.categoryName} Hampir Penuh (${alert.percent}%)`}
                  </strong>{" "}
                  — Terpakai {masked(formatIdr(alert.spent))} dari batas{" "}
                  {masked(formatIdr(alert.limit))}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("budgets")}
                className="shrink-0 font-bold underline"
              >
                Atur Budget
              </button>
            </div>
          ))}

          {monthlyInsight.currentMonthExpense > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-nusa-primary/25 bg-nusa-primary/5 px-4 py-3 text-xs text-foreground">
              <div className="flex min-w-0 items-center gap-2.5">
                <TrendingUp className="h-4 w-4 shrink-0 text-brand" />
                <p>
                  <strong>Ringkasan Bulan Ini:</strong>{" "}
                  {monthlyInsight.deltaPercent !== null ? (
                    monthlyInsight.isSavingMore ? (
                      <>
                        Pengeluaran bulan ini{" "}
                        <strong className="text-positive">
                          {Math.abs(monthlyInsight.deltaPercent)}% lebih hemat
                        </strong>{" "}
                        dibanding bulan lalu.
                      </>
                    ) : (
                      <>
                        Pengeluaran bulan ini{" "}
                        <strong className="text-negative">
                          naik {monthlyInsight.deltaPercent}%
                        </strong>{" "}
                        dibanding bulan lalu.
                      </>
                    )
                  ) : (
                    <>Total pengeluaran bulan ini {masked(formatIdr(monthlyInsight.currentMonthExpense))}.</>
                  )}
                  {monthlyInsight.topCategoryName && (
                    <>
                      {" "}
                      Pos terbesar: <strong>{monthlyInsight.topCategoryName}</strong> (
                      {masked(formatIdr(monthlyInsight.topCategoryAmount))}).
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("reports")}
                className="shrink-0 font-semibold text-brand hover:underline"
              >
                Detail Laporan
              </button>
            </div>
          )}
        </div>
      )}

      {/* Balance Summary Card & Quick Actions */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <div
            data-tour="hero-balance"
            className="relative overflow-hidden rounded-2xl border border-nusa-gold/30 bg-gradient-to-br from-[#031D16] via-[#053024] to-[#08523E] p-5 text-white shadow-md sm:p-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-nusa-gold/15 blur-3xl"
            />
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("accounts")}
                  className="text-left text-xs font-semibold tracking-wide text-nusa-goldlight hover:underline"
                >
                  Total Saldo ({activeAccounts.length} akun aktif)
                </button>
                <button
                  type="button"
                  onClick={() => setHideBalance(!hideBalance)}
                  aria-label={hideBalance ? "Tampilkan saldo" : "Sembunyikan saldo"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#DCECE4] transition-colors hover:bg-white/20 hover:text-white"
                >
                  {hideBalance ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 break-words font-display text-2xl font-extrabold tabular-nums tracking-tight sm:text-3xl lg:text-[34px]">
                {masked(formatIdr(totalBalance))}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#CFE0D7]">
                <span>
                  Arus kas bersih ({enterpriseMetrics.range.label}):{" "}
                  <strong
                    className={
                      enterpriseMetrics.netCashFlow >= 0 ? "text-[#7ADFA8]" : "text-red-300"
                    }
                  >
                    {masked(formatCompactIdr(enterpriseMetrics.netCashFlow))}
                  </strong>
                </span>
                {enterpriseMetrics.periodIncome > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-nusa-goldlight">
                    Tabungan {enterpriseMetrics.savingsRatePct}%
                  </span>
                )}
              </p>

              {/* Clickable Liquid Asset Breakdown: Cash | Bank | E-Wallet */}
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("accounts")}
                  className="rounded-xl bg-white/[0.07] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.13]"
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#CFE0D7]">
                    <Wallet className="h-3 w-3 text-nusa-goldlight" />
                    Kas
                  </span>
                  <span className="mt-0.5 block truncate font-display text-xs font-bold tabular-nums text-white sm:text-sm">
                    {masked(formatCompactIdr(enterpriseMetrics.cashBalance))}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("accounts")}
                  className="rounded-xl bg-white/[0.07] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.13]"
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#CFE0D7]">
                    <Landmark className="h-3 w-3 text-nusa-goldlight" />
                    Bank
                  </span>
                  <span className="mt-0.5 block truncate font-display text-xs font-bold tabular-nums text-white sm:text-sm">
                    {masked(formatCompactIdr(enterpriseMetrics.bankBalance))}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("accounts")}
                  className="rounded-xl bg-white/[0.07] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.13]"
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#CFE0D7]">
                    <Smartphone className="h-3 w-3 text-nusa-goldlight" />
                    E-Wallet
                  </span>
                  <span className="mt-0.5 block truncate font-display text-xs font-bold tabular-nums text-white sm:text-sm">
                    {masked(formatCompactIdr(enterpriseMetrics.ewalletBalance))}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Clickable Pemasukan | Pengeluaran strip */}
          <div className="grid grid-cols-2 divide-x divide-border rounded-2xl border border-border bg-card shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className="min-w-0 px-3.5 py-3 text-left transition-colors hover:bg-muted/40 sm:px-4 sm:py-3.5"
            >
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 text-positive" />
                <span className="truncate">Pemasukan</span>
              </p>
              <p className="mt-1 truncate font-display text-sm font-extrabold tabular-nums text-positive sm:text-lg">
                {masked(formatIdr(enterpriseMetrics.periodIncome))}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className="min-w-0 px-3.5 py-3 text-left transition-colors hover:bg-muted/40 sm:px-4 sm:py-3.5"
            >
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-negative" />
                <span className="truncate">Pengeluaran</span>
              </p>
              <p className="mt-1 truncate font-display text-sm font-extrabold tabular-nums text-negative sm:text-lg">
                {masked(formatIdr(enterpriseMetrics.periodExpense))}
              </p>
            </button>
          </div>

          {/* 4 Quick Action Tiles — Signature NUSARTA Emerald + Gold */}
          <div data-tour="quick-actions" className="space-y-4">
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => openAddTransaction("expense")}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#052D22] px-2 py-3 text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#074434] dark:bg-[#0A3E2F] dark:hover:bg-[#0E513E]"
            >
              <Plus className="h-5 w-5 text-nusa-goldlight" />
              <span className="text-xs font-semibold">Tambah</span>
            </button>
            <button
              type="button"
              onClick={() => openAddTransaction("transfer")}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#052D22] px-2 py-3 text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#074434] dark:bg-[#0A3E2F] dark:hover:bg-[#0E513E]"
            >
              <ArrowLeftRight className="h-5 w-5 text-nusa-goldlight" />
              <span className="text-xs font-semibold">Transfer</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("budgets")}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#052D22] px-2 py-3 text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#074434] dark:bg-[#0A3E2F] dark:hover:bg-[#0E513E]"
            >
              <PieChart className="h-5 w-5 text-nusa-goldlight" />
              <span className="text-xs font-semibold">Anggaran</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#052D22] px-2 py-3 text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#074434] dark:bg-[#0A3E2F] dark:hover:bg-[#0E513E]"
            >
              <BarChart3 className="h-5 w-5 text-nusa-goldlight" />
              <span className="text-xs font-semibold">Laporan</span>
            </button>
          </div>

          <QuickTemplatesBar compact />
          </div>
        </div>

        {/* 6-month cashflow chart */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">Arus Kas 6 Bulan</h2>
              <p className="text-xs text-muted-foreground">Perbandingan pemasukan &amp; pengeluaran</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Lihat Laporan
            </button>
          </div>
          <div className="mt-5 flex h-40 items-end gap-3">
            {monthlySeries.map((bucket) => {
              const incH = Math.max(4, Math.round((bucket.income / maxBucketValue) * 100));
              const expH = Math.max(4, Math.round((bucket.expense / maxBucketValue) * 100));
              return (
                <div key={bucket.key} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-32 w-full items-end justify-center gap-1">
                    <div
                      title={`Pemasukan ${bucket.label}: ${formatIdr(bucket.income)}`}
                      className="w-3 rounded-t-md bg-positive/80 transition-all"
                      style={{ height: `${bucket.income > 0 ? incH : 4}%` }}
                    />
                    <div
                      title={`Pengeluaran ${bucket.label}: ${formatIdr(bucket.expense)}`}
                      className="w-3 rounded-t-md bg-negative/80 transition-all"
                      style={{ height: `${bucket.expense > 0 ? expH : 4}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">{bucket.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-positive" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-negative" />
              Pengeluaran
            </span>
          </div>
        </div>
      </div>

      {/* Category Spending Breakdown & Live Bank/E-Wallet Sync Status */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-foreground">
                Pengeluaran per Kategori ({enterpriseMetrics.range.label})
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Klik kategori atau tombol rincian untuk menelusuri transaksi sumber
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Rincian
            </button>
          </div>
          {enterpriseMetrics.categoryBreakdown.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
              Belum ada pengeluaran tercatat pada periode {enterpriseMetrics.range.label}.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {enterpriseMetrics.categoryBreakdown.map((cat) => (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => setActiveTab("transactions")}
                  className="block w-full rounded-xl p-1.5 text-left transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                      <span className="text-[10px] font-normal text-muted-foreground">
                        ({cat.count}x)
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-foreground">
                      {masked(formatIdr(cat.amount))}{" "}
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {cat.percentage}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, cat.percentage)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                <Link2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-foreground">
                  Koneksi Bank &amp; E-Wallet
                </h2>
                <p className="text-xs text-muted-foreground">
                  NUSARTA Connect · Tanpa PIN &amp; OTP Bank
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("hub")}
              className="shrink-0 text-xs font-semibold text-brand hover:underline"
            >
              Kelola
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("hub")}
              className="rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-brand/50"
            >
              <p className="text-xs text-muted-foreground">Koneksi Aktif</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-foreground">
                {data.connections.filter((c) => c.status === "active").length}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Saldo penyedia resmi
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("accounts")}
              className="rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-brand/50"
            >
              <p className="text-xs text-muted-foreground">Rekening Tercatat</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-foreground">
                {activeAccounts.length}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Saldo buku besar
              </p>
            </button>
          </div>
          <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            Saldo penyedia tampil otomatis untuk rekening terhubung. Rekening lain dihitung dari catatan transaksi dan dapat direkonsiliasi kapan saja.
          </p>
        </section>
      </div>

      {/* Financial Health Score & Month-End Balance Forecast */}
      <div data-tour="health-forecast" className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">
                  Skor Kesehatan Keuangan
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Rasio tabungan {health.savingsRate}% bulan ini
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                health.score >= 80
                  ? "bg-positive/15 text-positive"
                  : health.score >= 60
                    ? "bg-nusa-primary/15 text-brand"
                    : health.score >= 40
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "bg-negative/15 text-negative"
              }`}
            >
              {health.grade}
            </span>
          </div>
          <div className="mt-3.5 flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-extrabold text-foreground">
              {health.score}
            </span>
            <span className="text-xs font-medium text-muted-foreground">/ 100</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all ${
                health.score >= 80
                  ? "bg-positive"
                  : health.score >= 60
                    ? "bg-brand"
                    : health.score >= 40
                      ? "bg-nusa-gold"
                      : "bg-negative"
              }`}
              style={{ width: `${health.score}%` }}
            />
          </div>
          <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
            {health.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-1.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
                  forecast.isDeficitRisk
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-nusa-gold/18 text-nusa-gold"
                }`}
              >
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">
                  Proyeksi Saldo Akhir Bulan
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Berdasarkan pola belanja {forecast.daysElapsed} hari berjalan
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                forecast.isDeficitRisk
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-positive/15 text-positive"
              }`}
            >
              {forecast.isDeficitRisk ? "Risiko Defisit" : "Aman"}
            </span>
          </div>
          <p
            className={`mt-3.5 font-display text-2xl font-extrabold sm:text-3xl ${
              forecast.isDeficitRisk ? "text-negative" : "text-foreground"
            }`}
          >
            {masked(formatIdr(forecast.projectedEndBalance))}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-muted/60 p-3 text-xs">
            <div>
              <p className="text-[10px] text-muted-foreground">Rata-rata/hari</p>
              <p className="mt-0.5 font-bold text-foreground">
                {masked(formatCompactIdr(forecast.dailyAverageExpense))}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">Sisa Bulan</p>
              <p className="mt-0.5 font-bold text-foreground">{forecast.daysRemaining} hari</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">Est. Belanja Sisa</p>
              <p className="mt-0.5 font-bold text-negative">
                {masked(formatCompactIdr(forecast.projectedRemainingExpense))}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Accounts overview */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-foreground">Akun Keuangan</h2>
            <p className="text-xs text-muted-foreground">Kas, bank, e-wallet, dan akun manual lainnya</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openAddAccount}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-2 text-xs font-semibold text-foreground hover:border-brand"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Akun
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("accounts")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Kelola Semua
            </button>
          </div>
        </div>

        {activeAccounts.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center">
            <Landmark className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-foreground">Belum ada akun keuangan</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tambahkan dompet tunai, rekening bank, atau e-wallet untuk mulai mencatat saldo.
            </p>
            <button
              type="button"
              onClick={openAddAccount}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              <Plus className="h-4 w-4" />
              Buat Akun Pertama
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {activeAccounts.slice(0, 4).map((acc) => {
              const inst = acc.institution_id ? institutionMap.get(acc.institution_id) : null;
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl border border-border bg-background p-4 transition-colors hover:border-brand/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <InstitutionBadge
                      name={acc.display_name || acc.name}
                      type={acc.type}
                      institutionCode={inst?.code}
                      size="sm"
                    />
                    {acc.is_primary ? (
                      <Star className="h-3.5 w-3.5 fill-nusa-gold text-nusa-gold" aria-label="Akun utama" />
                    ) : (
                      <span className="rounded-full bg-nusa-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                        {acc.last_synced_at ? "Auto-Sync" : "Manual"}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 truncate text-sm font-semibold text-foreground">
                    {acc.display_name || acc.name}
                  </p>
                  {acc.masked_account_number && (
                    <p className="text-[11px] text-muted-foreground">{acc.masked_account_number}</p>
                  )}
                  <p className="mt-2 font-display text-lg font-bold text-foreground">
                    {masked(formatIdr(acc.balance, acc.currency_code))}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent transactions & Goals */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">Transaksi Terbaru</h2>
              <p className="text-xs text-muted-foreground">Aktivitas terakhir di semua akunmu</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center">
              <Wallet className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">Belum ada transaksi</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Mulai catat pemasukan atau pengeluaran pertamamu sekarang.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {recentTransactions.map((tx) => {
                const acc = accountMap.get(tx.account_id);
                const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                const toAcc = tx.transfer ? accountMap.get(tx.transfer.to_account_id) : null;
                const label =
                  tx.title ||
                  (tx.kind === "transfer"
                    ? `Pindah Saldo${toAcc ? ` ke ${toAcc.name}` : ""}`
                    : cat?.name || (tx.kind === "income" ? "Pemasukan" : "Pengeluaran"));
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          tx.kind === "income"
                            ? "bg-positive/15 text-positive"
                            : tx.kind === "transfer"
                              ? "bg-nusa-primary/15 text-brand"
                              : "bg-negative/15 text-negative"
                        }`}
                      >
                        {tx.kind === "income" ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : tx.kind === "transfer" ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{label}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {acc?.name ?? "Akun"} · {formatDateId(tx.occurred_at)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-bold ${
                        tx.kind === "income"
                          ? "text-positive"
                          : tx.kind === "transfer"
                            ? "text-brand"
                            : "text-negative"
                      }`}
                    >
                      {tx.kind === "income" ? "+" : tx.kind === "expense" ? "−" : ""}{" "}
                      {masked(formatIdr(tx.amount))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">Tujuan Keuangan</h2>
              <p className="text-xs text-muted-foreground">Progres tabungan aktifmu</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("goals")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Kelola Tujuan
            </button>
          </div>

          {activeGoals.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center">
              <Target className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">Belum ada tujuan keuangan</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tetapkan target dana darurat, gadget, atau liburan di tab Tujuan.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {activeGoals.map((goal) => {
                const pct = Math.min(100, Math.round((goal.current / Math.max(1, goal.target)) * 100));
                return (
                  <div key={goal.id} className="rounded-2xl border border-border bg-background p-4">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <p className="truncate font-semibold text-foreground">{goal.name}</p>
                      <span className="font-bold text-brand">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-nusa-primary to-nusa-gold"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {masked(formatIdr(goal.current))} dari {masked(formatIdr(goal.target))}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
