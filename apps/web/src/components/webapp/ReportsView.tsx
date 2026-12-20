"use client";

import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Printer, Repeat, TrendingDown, TrendingUp } from "lucide-react";
import { exportTransactionsCsv, formatDateId, formatIdr, logDataExportAudit } from "@/lib/finance-api";
import {
  computeFinancialHealthScore,
  computeMonthOverMonthCategories,
  detectSubscriptions,
} from "@/lib/insights-engine";
import { sanitizeCsvCell } from "@/lib/security-guard";
import { buildPrintableReportHtml } from "@/lib/smart-features";
import { getSupabaseClient } from "@/lib/supabase";
import { MonthlyRecapCard } from "./MonthlyRecapCard";
import { useWorkspace } from "./WorkspaceContext";

type ReportPeriod = "daily" | "weekly" | "monthly" | "yearly";

const PERIOD_LABELS: Array<{ id: ReportPeriod; label: string }> = [
  { id: "daily", label: "Hari Ini" },
  { id: "weekly", label: "7 Hari" },
  { id: "monthly", label: "Bulan Ini" },
  { id: "yearly", label: "Tahun Ini" },
];

export function ReportsView() {
  const { user, data, hideBalance, localePrefs, pinConfigured } = useWorkspace();
  const [period, setPeriod] = useState<ReportPeriod>("monthly");
  const [sheetsCopiedMsg, setSheetsCopiedMsg] = useState<string | null>(null);
  const masked = (val: string) =>
    hideBalance ? `${localePrefs.currency === "IDR" ? "Rp" : localePrefs.currency} ••••••••` : val;

  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const { filtered, totalIncome, totalExpense, breakdown } = useMemo(() => {
    const now = new Date();
    let start: Date;
    if (period === "daily") {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === "weekly") {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === "yearly") {
      start = new Date(now.getFullYear(), 0, 1);
    } else {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const list = data.transactions.filter(
      (t) => new Date(t.occurred_at).getTime() >= start.getTime(),
    );

    let inc = 0;
    let exp = 0;
    const byCategory = new Map<string, { name: string; color: string; amount: number }>();

    for (const tx of list) {
      if (tx.kind === "income") inc += tx.amount;
      if (tx.kind === "expense") {
        exp += tx.amount;
        const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
        const key = cat?.id ?? "uncategorized";
        const current = byCategory.get(key) ?? {
          name: cat?.name ?? "Tanpa Kategori",
          color: cat?.color ?? "#075C43",
          amount: 0,
        };
        current.amount += tx.amount;
        byCategory.set(key, current);
      }
    }

    const sorted = Array.from(byCategory.values()).sort((a, b) => b.amount - a.amount);
    return { filtered: list, totalIncome: inc, totalExpense: exp, breakdown: sorted };
  }, [data.transactions, period, categoryMap]);

  const net = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round((net / totalIncome) * 100)) : 0;

  const momItems = useMemo(
    () => computeMonthOverMonthCategories(data.transactions, data.categories),
    [data.transactions, data.categories],
  );
  const subscriptions = useMemo(
    () => detectSubscriptions(data.transactions),
    [data.transactions],
  );
  const monthlySubTotal = useMemo(
    () => subscriptions.reduce((sum, item) => sum + item.monthlyAmount, 0),
    [subscriptions],
  );
  const totalLiquid = useMemo(
    () =>
      data.accounts
        .filter((a) => !a.is_archived)
        .reduce((s, a) => s + a.balance, 0),
    [data.accounts],
  );
  const health = useMemo(
    () =>
      computeFinancialHealthScore({
        monthIncome: totalIncome,
        monthExpense: totalExpense,
        totalLiquidBalance: totalLiquid,
        budgets: data.budgets,
        transactions: data.transactions,
        pinConfigured,
      }),
    [totalIncome, totalExpense, totalLiquid, data.budgets, data.transactions, pinConfigured],
  );
  const monthLabel = useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
    [],
  );

  function handleExport() {
    const csv = `\uFEFF${exportTransactionsCsv(filtered, data.accounts, data.categories)}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nusarta-laporan-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    const client = getSupabaseClient();
    if (client) void logDataExportAudit(client, "csv", filtered.length);
  }

  async function handleExportGoogleSheets() {
    const accMap = new Map(data.accounts.map((a) => [a.id, a.display_name || a.name]));
    const header = ["Tanggal", "Jenis", "Judul", "Kategori", "Akun", "Nominal", "Catatan"].join("\t");
    const rows = filtered.map((tx) =>
      [
        formatDateId(tx.occurred_at),
        tx.kind,
        sanitizeCsvCell(tx.title || ""),
        sanitizeCsvCell(tx.category_id ? (categoryMap.get(tx.category_id)?.name ?? "") : ""),
        sanitizeCsvCell(accMap.get(tx.account_id) ?? ""),
        String(tx.amount),
        sanitizeCsvCell(tx.note || ""),
      ].join("\t"),
    );
    const tsv = [header, ...rows].join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      setSheetsCopiedMsg("Data disalin ke clipboard. Tempel (Ctrl+V) di Google Sheets yang terbuka.");
    } catch {
      setSheetsCopiedMsg("Membuka Google Sheets baru. Kamu juga bisa impor file CSV.");
    }
    window.open("https://sheets.new", "_blank", "noopener,noreferrer");
    const client = getSupabaseClient();
    if (client) void logDataExportAudit(client, "csv", filtered.length);
  }

  function handleExportPdf() {
    const client = getSupabaseClient();
    if (client) void logDataExportAudit(client, "pdf", filtered.length);
    const periodLabel = PERIOD_LABELS.find((p) => p.id === period)?.label ?? "Bulan Ini";
    const userName =
      data.profile?.display_name?.trim() ||
      (typeof user?.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : null) ||
      "Pengguna NUSARTA";
    const html = buildPrintableReportHtml({
      userName,
      userEmail: user?.email ?? "-",
      periodLabel,
      totalIncome,
      totalExpense,
      net,
      savingsRate,
      breakdown,
      transactions: filtered,
      accounts: data.accounts,
      categories: data.categories,
    });
    const printWin = window.open("", "_blank", "noopener,noreferrer,width=900,height=720");
    if (!printWin) return;
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    window.setTimeout(() => {
      try {
        printWin.print();
      } catch {
        /* user closed preview window */
      }
    }, 300);
  }

  return (
    <div className="space-y-6">
      <div
        data-tour="reports-toolbar"
        className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-muted p-1">
          {PERIOD_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                period === item.id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportPdf}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-40"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExport}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:border-brand disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => void handleExportGoogleSheets()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/10 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-600/15 disabled:opacity-40 dark:text-emerald-300"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Google Sheets
          </button>
        </div>
      </div>

      {sheetsCopiedMsg && (
        <p className="rounded-2xl border border-positive/30 bg-positive/10 px-4 py-2.5 text-xs font-medium text-positive">
          {sheetsCopiedMsg}
        </p>
      )}

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs text-muted-foreground">Total Pemasukan</p>
          <p className="mt-2 font-display text-2xl font-bold text-positive">
            {masked(formatIdr(totalIncome))}
          </p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs text-muted-foreground">Total Pengeluaran</p>
          <p className="mt-2 font-display text-2xl font-bold text-negative">
            {masked(formatIdr(totalExpense))}
          </p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs text-muted-foreground">Arus Kas Bersih</p>
          <p
            className={`mt-2 font-display text-2xl font-bold ${
              net >= 0 ? "text-brand" : "text-negative"
            }`}
          >
            {masked(formatIdr(net))}
          </p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs text-muted-foreground">Rasio Tabungan</p>
          <p className="mt-2 font-display text-2xl font-bold text-foreground">
            {savingsRate}%
          </p>
        </div>
      </div>

      {/* Shareable Monthly Recap Card (PNG Download + WhatsApp) */}
      <MonthlyRecapCard
        monthLabel={monthLabel}
        healthScore={health.score}
        healthGrade={health.grade}
        savingsRate={savingsRate}
        totalIncome={totalIncome}
        totalExpense={totalExpense}
        net={net}
        topCategoryName={breakdown[0]?.name ?? null}
        topCategoryAmount={breakdown[0]?.amount ?? 0}
        currencyCode={localePrefs.currency || "IDR"}
      />

      {/* Expense breakdown by category */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h2 className="font-display text-base font-bold text-foreground">
          Komposisi Pengeluaran per Kategori
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Berdasarkan {filtered.filter((t) => t.kind === "expense").length} transaksi pengeluaran
        </p>

        {breakdown.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
            Belum ada pengeluaran tercatat pada periode ini.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {breakdown.map((item) => {
              const pct = totalExpense > 0 ? Math.round((item.amount / totalExpense) * 100) : 0;
              return (
                <div key={item.name}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="text-xs font-semibold text-foreground">
                      {masked(formatIdr(item.amount))}{" "}
                      <span className="text-muted-foreground">({pct}%)</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Month-over-Month Category Comparison & Subscription Tracker */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-foreground">
            Perbandingan Bulan Ini vs Bulan Lalu
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Perubahan pengeluaran tiap kategori dibanding bulan sebelumnya
          </p>

          {momItems.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center text-xs text-muted-foreground">
              Belum ada data pengeluaran yang cukup untuk perbandingan antar bulan.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {momItems.slice(0, 8).map((item) => {
                const isUp = item.delta > 0;
                const isDown = item.delta < 0;
                return (
                  <li
                    key={item.categoryId}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-semibold text-foreground">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.categoryName}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Bulan ini {masked(formatIdr(item.thisMonth))} · Lalu{" "}
                        {masked(formatIdr(item.lastMonth))}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        item.deltaPercent === null
                          ? "bg-muted text-muted-foreground"
                          : isUp
                            ? "bg-negative/12 text-negative"
                            : isDown
                              ? "bg-positive/12 text-positive"
                              : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.deltaPercent === null ? (
                        "Baru"
                      ) : (
                        <>
                          {isUp ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : isDown ? (
                            <TrendingDown className="h-3 w-3" />
                          ) : null}
                          {isUp ? "+" : ""}
                          {item.deltaPercent}%
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <Repeat className="h-4 w-4 text-brand" />
                Pelacak Langganan Bulanan
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Pengeluaran rutin terdeteksi otomatis dari riwayat transaksi
              </p>
            </div>
            {subscriptions.length > 0 && (
              <div className="rounded-2xl bg-nusa-primary/10 px-3 py-1.5 text-right">
                <p className="text-[10px] font-medium text-muted-foreground">Total / Bulan</p>
                <p className="font-display text-sm font-bold text-brand">
                  {masked(formatIdr(monthlySubTotal))}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {masked(formatIdr(monthlySubTotal * 12))}/tahun
                </p>
              </div>
            )}
          </div>

          {subscriptions.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center text-xs text-muted-foreground">
              Belum ada langganan rutin terdeteksi. Tagihan bulanan seperti streaming, internet,
              atau keanggotaan akan muncul otomatis di sini.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {subscriptions.slice(0, 8).map((sub) => (
                <li
                  key={sub.key}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{sub.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Tercatat {sub.occurrences}x · Terakhir {formatDateId(sub.lastDate)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-foreground">
                      {masked(formatIdr(sub.monthlyAmount))}/bln
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {masked(formatIdr(sub.annualAmount))}/thn
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
