import { describe, expect, it } from "vitest";
import {
  computeEnterpriseDashboardMetrics,
  resolvePeriodDateRange,
} from "../enterprise-dashboard";
import type { Account, Category, Transaction } from "../finance-types";
import type { FxRateTable } from "../fx-rates";

const FX_RATES: FxRateTable = {
  base: "USD",
  updatedAt: "2026-12-26T00:00:00Z",
  source: "baseline",
  rates: {
    USD: 1,
    IDR: 16000,
    SGD: 1.35,
  },
};

const ACCOUNTS: Account[] = [
  {
    id: "acc-cash",
    user_id: "u-1",
    name: "Dompet Kas",
    type: "cash",
    balance: 500_000,
    opening_balance: 500_000,
    currency_code: "IDR",
    is_archived: false,
    institution_id: null,
    masked_account_number: null,
    last_four: null,
    display_name: "Dompet Kas",
    is_primary: true,
    connection_type: "manual",
    connection_status: "manual",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "acc-bank",
    user_id: "u-1",
    name: "BCA Bisnis",
    type: "bank",
    balance: 10_000_000,
    opening_balance: 10_000_000,
    currency_code: "IDR",
    is_archived: false,
    institution_id: null,
    masked_account_number: null,
    last_four: "8891",
    display_name: "BCA Bisnis",
    is_primary: false,
    connection_type: "manual",
    connection_status: "manual",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "acc-wallet",
    user_id: "u-1",
    name: "DANA",
    type: "ewallet",
    balance: 1_000_000,
    opening_balance: 1_000_000,
    currency_code: "IDR",
    is_archived: false,
    institution_id: null,
    masked_account_number: null,
    last_four: "1234",
    display_name: "DANA",
    is_primary: false,
    connection_type: "manual",
    connection_status: "manual",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
];

const CATEGORIES: Category[] = [
  {
    id: "cat-ops",
    user_id: "u-1",
    name: "Operasional",
    kind: "expense",
    icon: null,
    color: "#DC2626",
    is_default: false,
    is_archived: false,
    created_at: "2026-12-01T00:00:00Z",
  },
];

const TRANSACTIONS: Transaction[] = [
  {
    id: "tx-1",
    user_id: "u-1",
    account_id: "acc-bank",
    category_id: null,
    kind: "income",
    source: "manual",
    amount: 5_000_000,
    title: "Pembayaran Klien",
    note: null,
    status: "completed",
    occurred_at: "2026-12-26T08:00:00Z",
    created_at: "2026-12-26T08:00:00Z",
    updated_at: "2026-12-26T08:00:00Z",
  },
  {
    id: "tx-2",
    user_id: "u-1",
    account_id: "acc-wallet",
    category_id: "cat-ops",
    kind: "expense",
    source: "manual",
    amount: 1_000_000,
    title: "Server & Internet",
    note: null,
    status: "completed",
    occurred_at: "2026-12-26T09:00:00Z",
    created_at: "2026-12-26T09:00:00Z",
    updated_at: "2026-12-26T09:00:00Z",
  },
  {
    id: "tx-old",
    user_id: "u-1",
    account_id: "acc-cash",
    category_id: "cat-ops",
    kind: "expense",
    source: "manual",
    amount: 300_000,
    title: "Pembelian Bulan Lalu",
    note: null,
    status: "completed",
    occurred_at: "2026-11-10T09:00:00Z",
    created_at: "2026-11-10T09:00:00Z",
    updated_at: "2026-11-10T09:00:00Z",
  },
];

describe("Phase 3 Enterprise Dashboard analytics engine", () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");

  it("computes cash/bank/ewallet breakdown, net cash flow, savings rate, and category breakdown accurately", () => {
    const metrics = computeEnterpriseDashboardMetrics({
      accounts: ACCOUNTS,
      transactions: TRANSACTIONS,
      categories: CATEGORIES,
      filter: { preset: "month", customFrom: "", customTo: "", accountId: "all" },
      displayCurrency: "IDR",
      fxRates: FX_RATES,
      now: fixedNow,
    });

    expect(metrics.cashBalance).toBe(500_000);
    expect(metrics.bankBalance).toBe(10_000_000);
    expect(metrics.ewalletBalance).toBe(1_000_000);
    expect(metrics.totalBalance).toBe(11_500_000);
    expect(metrics.periodIncome).toBe(5_000_000);
    expect(metrics.periodExpense).toBe(1_000_000);
    expect(metrics.netCashFlow).toBe(4_000_000);
    expect(metrics.savingsRatePct).toBe(80);
    expect(metrics.transactionCount).toBe(2);
    expect(metrics.categoryBreakdown[0]).toMatchObject({
      categoryId: "cat-ops",
      name: "Operasional",
      amount: 1_000_000,
      percentage: 100,
    });
  });

  it("filters cleanly by specific account and custom date range", () => {
    const bankOnly = computeEnterpriseDashboardMetrics({
      accounts: ACCOUNTS,
      transactions: TRANSACTIONS,
      categories: CATEGORIES,
      filter: { preset: "year", customFrom: "", customTo: "", accountId: "acc-bank" },
      displayCurrency: "IDR",
      fxRates: FX_RATES,
      now: fixedNow,
    });
    expect(bankOnly.totalBalance).toBe(10_000_000);
    expect(bankOnly.periodIncome).toBe(5_000_000);
    expect(bankOnly.periodExpense).toBe(0);

    const customRange = resolvePeriodDateRange(
      { preset: "custom", customFrom: "2026-11-01", customTo: "2026-11-30", accountId: "all" },
      fixedNow,
    );
    expect(customRange.label).toBe("2026-11-01 s/d 2026-11-30");
    const novMetrics = computeEnterpriseDashboardMetrics({
      accounts: ACCOUNTS,
      transactions: TRANSACTIONS,
      categories: CATEGORIES,
      filter: { preset: "custom", customFrom: "2026-11-01", customTo: "2026-11-30", accountId: "all" },
      displayCurrency: "IDR",
      fxRates: FX_RATES,
      now: fixedNow,
    });
    expect(novMetrics.periodExpense).toBe(300_000);
    expect(novMetrics.transactionCount).toBe(1);
  });
});
