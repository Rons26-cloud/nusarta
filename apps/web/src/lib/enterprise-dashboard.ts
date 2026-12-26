/**
 * NUSARTA Enterprise Dashboard Analytics Engine — Phase 3.
 * Computes live, period-filtered, account-filtered, and workspace-aware KPIs
 * directly from real Supabase accounts, transactions, categories, and business entries.
 */

import type { Account, Category, Transaction } from "./finance-types";
import { convertCurrency, type FxRateTable } from "./fx-rates";

export type DashboardPeriodPreset = "today" | "week" | "month" | "year" | "custom";

export interface DashboardFilterState {
  preset: DashboardPeriodPreset;
  customFrom: string; // YYYY-MM-DD
  customTo: string; // YYYY-MM-DD
  accountId: string; // "all" or account UUID
}

export interface PeriodDateRange {
  startMs: number;
  endMs: number;
  label: string;
}

export interface CategorySpendSlice {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface EnterpriseDashboardMetrics {
  range: PeriodDateRange;
  totalBalance: number;
  cashBalance: number;
  bankBalance: number;
  ewalletBalance: number;
  otherBalance: number;
  periodIncome: number;
  periodExpense: number;
  netCashFlow: number;
  savingsRatePct: number;
  transactionCount: number;
  filteredTransactions: Transaction[];
  categoryBreakdown: CategorySpendSlice[];
}

export function resolvePeriodDateRange(
  filter: DashboardFilterState,
  now = new Date(),
): PeriodDateRange {
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  if (filter.preset === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: endOfToday.getTime(), label: "Hari Ini" };
  }

  if (filter.preset === "week") {
    const start = new Date(endOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: endOfToday.getTime(), label: "7 Hari Terakhir" };
  }

  if (filter.preset === "year") {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: endOfToday.getTime(), label: `Tahun ${now.getFullYear()}` };
  }

  if (filter.preset === "custom" && filter.customFrom && filter.customTo) {
    const s = new Date(`${filter.customFrom}T00:00:00`);
    const e = new Date(`${filter.customTo}T23:59:59.999`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s.getTime() <= e.getTime()) {
      return {
        startMs: s.getTime(),
        endMs: e.getTime(),
        label: `${filter.customFrom} s/d ${filter.customTo}`,
      };
    }
  }

  // Default: current calendar month
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  return { startMs: start.getTime(), endMs: endOfToday.getTime(), label: "Bulan Ini" };
}

export function computeEnterpriseDashboardMetrics(params: {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  filter: DashboardFilterState;
  displayCurrency: string;
  fxRates: FxRateTable;
  now?: Date;
}): EnterpriseDashboardMetrics {
  const { accounts, transactions, categories, filter, displayCurrency, fxRates } = params;
  const range = resolvePeriodDateRange(filter, params.now);

  const activeAccounts = accounts.filter(
    (a) => !a.is_archived && (filter.accountId === "all" || a.id === filter.accountId),
  );

  let cashBalance = 0;
  let bankBalance = 0;
  let ewalletBalance = 0;
  let otherBalance = 0;

  for (const acc of activeAccounts) {
    const converted = convertCurrency(
      acc.balance,
      acc.currency_code,
      displayCurrency,
      fxRates,
    );
    if (acc.type === "cash") cashBalance += converted;
    else if (acc.type === "bank") bankBalance += converted;
    else if (acc.type === "ewallet") ewalletBalance += converted;
    else otherBalance += converted;
  }

  const totalBalance = cashBalance + bankBalance + ewalletBalance + otherBalance;

  const accountCurrencyMap = new Map(accounts.map((a) => [a.id, a.currency_code || "IDR"]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const filteredTransactions: Transaction[] = [];
  let periodIncome = 0;
  let periodExpense = 0;
  const catTotals = new Map<string, { name: string; color: string; amount: number; count: number }>();

  for (const tx of transactions) {
    if (filter.accountId !== "all" && tx.account_id !== filter.accountId) continue;
    const ts = Date.parse(tx.occurred_at);
    if (!Number.isFinite(ts) || ts < range.startMs || ts > range.endMs) continue;

    filteredTransactions.push(tx);
    const txCurrency = accountCurrencyMap.get(tx.account_id) ?? "IDR";
    const amount = convertCurrency(tx.amount, txCurrency, displayCurrency, fxRates);

    if (tx.kind === "income") {
      periodIncome += amount;
    } else if (tx.kind === "expense") {
      periodExpense += amount;
      const cat = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
      const catKey = cat?.id ?? "uncategorized";
      const prev = catTotals.get(catKey) ?? {
        name: cat?.name ?? "Lainnya",
        color: cat?.color ?? "#64748B",
        amount: 0,
        count: 0,
      };
      prev.amount += amount;
      prev.count += 1;
      catTotals.set(catKey, prev);
    }
  }

  const netCashFlow = periodIncome - periodExpense;
  const savingsRatePct =
    periodIncome > 0 ? Math.max(-100, Math.min(100, Math.round((netCashFlow / periodIncome) * 100))) : 0;

  const categoryBreakdown: CategorySpendSlice[] = Array.from(catTotals.entries())
    .map(([categoryId, info]) => ({
      categoryId,
      name: info.name,
      color: info.color,
      amount: info.amount,
      count: info.count,
      percentage: periodExpense > 0 ? Math.round((info.amount / periodExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  return {
    range,
    totalBalance,
    cashBalance,
    bankBalance,
    ewalletBalance,
    otherBalance,
    periodIncome,
    periodExpense,
    netCashFlow,
    savingsRatePct,
    transactionCount: filteredTransactions.length,
    filteredTransactions,
    categoryBreakdown,
  };
}
