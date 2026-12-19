import { describe, expect, it } from "vitest";
import type { Budget, Category, Transaction } from "../finance-types";
import {
  computeFinancialHealthScore,
  computeMonthEndForecast,
  computeMonthOverMonthCategories,
  detectDuplicateTransactions,
  detectSubscriptions,
  extractTagsFromText,
  extractTransactionTags,
} from "../insights-engine";

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: overrides.id ?? "tx-1",
    user_id: "user-1",
    account_id: overrides.account_id ?? "acc-1",
    category_id: overrides.category_id ?? null,
    kind: overrides.kind ?? "expense",
    source: overrides.source ?? "manual",
    amount: overrides.amount ?? 50_000,
    title: overrides.title ?? "Transaksi",
    note: overrides.note ?? null,
    status: overrides.status ?? "posted",
    occurred_at: overrides.occurred_at ?? "2026-12-10T10:00:00.000Z",
    created_at: overrides.created_at ?? "2026-12-10T10:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-12-10T10:00:00.000Z",
  };
}

describe("insights-engine", () => {
  it("extracts unique hashtags from title and note", () => {
    expect(extractTagsFromText("Makan siang #Kantor #reimburse #KANTOR")).toEqual([
      "#Kantor",
      "#reimburse",
    ]);
    expect(
      extractTransactionTags({
        title: "Hotel #Liburan",
        note: "Bareng #Keluarga #liburan",
      }),
    ).toEqual(["#Liburan", "#Keluarga"]);
  });

  it("computes high financial health score when savings, budget, liquidity, and PIN are strong", () => {
    const nowIso = new Date().toISOString();
    const budgets: Budget[] = [
      {
        id: "b-1",
        user_id: "user-1",
        category_id: "cat-food",
        amount: 2_000_000,
        period: "monthly",
        alert_threshold: 80,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ];
    const txs: Transaction[] = [
      makeTx({ id: "t-1", kind: "expense", category_id: "cat-food", amount: 1_000_000, occurred_at: nowIso }),
    ];

    const res = computeFinancialHealthScore({
      monthIncome: 10_000_000,
      monthExpense: 2_000_000,
      totalLiquidBalance: 15_000_000,
      budgets,
      transactions: txs,
      pinConfigured: true,
    });

    expect(res.score).toBe(100);
    expect(res.grade).toBe("Sangat Sehat");
    expect(res.savingsRate).toBe(80);
    expect(res.tips.length).toBeGreaterThan(0);
  });

  it("computes lower score and actionable tips when deficit and no PIN", () => {
    const res = computeFinancialHealthScore({
      monthIncome: 3_000_000,
      monthExpense: 3_500_000,
      totalLiquidBalance: 200_000,
      budgets: [],
      transactions: [],
      pinConfigured: false,
    });

    expect(res.score).toBeLessThan(40);
    expect(res.grade).toBe("Waspada");
    expect(res.tips.length).toBe(2);
  });

  it("forecasts month-end balance and flags deficit risk accurately", () => {
    const now = new Date(2026, 11, 10, 12, 0, 0); // Dec 10, 2026 (31 days, 21 remaining)
    const txs: Transaction[] = [
      makeTx({ id: "1", amount: 500_000, occurred_at: new Date(2026, 11, 2).toISOString() }),
      makeTx({ id: "2", amount: 500_000, occurred_at: new Date(2026, 11, 8).toISOString() }),
    ];

    const safe = computeMonthEndForecast(txs, 5_000_000, now);
    expect(safe.daysElapsed).toBe(10);
    expect(safe.daysRemaining).toBe(21);
    expect(safe.dailyAverageExpense).toBe(100_000);
    expect(safe.projectedRemainingExpense).toBe(2_100_000);
    expect(safe.projectedEndBalance).toBe(2_900_000);
    expect(safe.isDeficitRisk).toBe(false);

    const risky = computeMonthEndForecast(txs, 1_000_000, now);
    expect(risky.projectedEndBalance).toBe(-1_100_000);
    expect(risky.isDeficitRisk).toBe(true);
  });

  it("detects subscriptions via keywords and multi-month recurrence", () => {
    const txs: Transaction[] = [
      makeTx({ id: "s1", title: "Netflix Premium", amount: 186_000, occurred_at: "2026-12-05T08:00:00Z" }),
      makeTx({ id: "s2", title: "Iuran Lingkungan", amount: 100_000, occurred_at: "2026-11-01T08:00:00Z" }),
      makeTx({ id: "s3", title: "Iuran Lingkungan", amount: 100_000, occurred_at: "2026-12-01T08:00:00Z" }),
      makeTx({ id: "s4", title: "Beli Sepatu", amount: 450_000, occurred_at: "2026-12-03T08:00:00Z" }),
    ];

    const subs = detectSubscriptions(txs);
    expect(subs.map((s) => s.name)).toEqual(["Netflix Premium", "Iuran Lingkungan"]);
    expect(subs[0].annualAmount).toBe(186_000 * 12);
    expect(subs[1].occurrences).toBe(2);
  });

  it("detects duplicate transactions on the same day, account, amount, and title", () => {
    const txs: Transaction[] = [
      makeTx({ id: "d1", title: "Kopi Kenangan", amount: 28_000, occurred_at: "2026-12-15T09:00:00Z" }),
      makeTx({ id: "d2", title: "kopi kenangan", amount: 28_000, occurred_at: "2026-12-15T09:02:00Z" }),
      makeTx({ id: "d3", title: "Kopi Kenangan", amount: 28_000, occurred_at: "2026-12-16T09:00:00Z" }),
      makeTx({ id: "d4", kind: "transfer", title: "Transfer", amount: 100_000, occurred_at: "2026-12-15T10:00:00Z" }),
      makeTx({ id: "d5", kind: "transfer", title: "Transfer", amount: 100_000, occurred_at: "2026-12-15T10:01:00Z" }),
    ];

    const dupes = detectDuplicateTransactions(txs);
    expect(dupes).toHaveLength(1);
    expect(dupes[0].original.id).toBe("d1");
    expect(dupes[0].duplicate.id).toBe("d2");
  });

  it("computes month-over-month category comparison and delta percentages", () => {
    const now = new Date(2026, 11, 15);
    const categories: Category[] = [
      {
        id: "cat-makan",
        user_id: "user-1",
        name: "Makan",
        kind: "expense",
        icon: "utensils",
        color: "#075C43",
        is_default: false,
        is_archived: false,
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "cat-trans",
        user_id: "user-1",
        name: "Transportasi",
        kind: "expense",
        icon: "car",
        color: "#D4AF37",
        is_default: false,
        is_archived: false,
        created_at: "2026-12-01T00:00:00Z",
      },
    ];
    const txs: Transaction[] = [
      makeTx({ id: "m1", category_id: "cat-makan", amount: 600_000, occurred_at: new Date(2026, 11, 5).toISOString() }),
      makeTx({ id: "m2", category_id: "cat-makan", amount: 500_000, occurred_at: new Date(2026, 10, 5).toISOString() }),
      makeTx({ id: "m3", category_id: "cat-trans", amount: 200_000, occurred_at: new Date(2026, 11, 6).toISOString() }),
    ];

    const items = computeMonthOverMonthCategories(txs, categories, now);
    expect(items).toHaveLength(2);
    expect(items[0].categoryName).toBe("Makan");
    expect(items[0].delta).toBe(100_000);
    expect(items[0].deltaPercent).toBe(20);
    expect(items[1].categoryName).toBe("Transportasi");
    expect(items[1].deltaPercent).toBeNull();
  });
});
