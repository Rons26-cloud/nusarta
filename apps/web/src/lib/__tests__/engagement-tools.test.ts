import { describe, expect, it } from "vitest";
import {
  buildMonthlyRecapWhatsappText,
  computeChallengeStats,
  createSavingChallenge,
  getDueRecurringBills,
  toggleChallengeStep,
} from "../engagement-tools";
import type { RecurringBillRecord } from "../smart-features";

describe("engagement-tools", () => {
  it("detects active due recurring bills sorted by oldest due date", () => {
    const bills: RecurringBillRecord[] = [
      {
        id: "b1",
        title: "Internet Wi-Fi",
        kind: "expense",
        amount: 350_000,
        frequency: "monthly",
        nextDueDate: "2026-12-20",
        accountId: "acc-1",
        categoryId: null,
        note: "",
        isActive: true,
      },
      {
        id: "b2",
        title: "Gaji Bulanan",
        kind: "income",
        amount: 8_000_000,
        frequency: "monthly",
        nextDueDate: "2026-12-25",
        accountId: "acc-1",
        categoryId: null,
        note: "",
        isActive: true,
      },
      {
        id: "b3",
        title: "Bayar Kos",
        kind: "expense",
        amount: 1_500_000,
        frequency: "monthly",
        nextDueDate: "2026-12-18",
        accountId: "acc-1",
        categoryId: null,
        note: "",
        isActive: true,
      },
      {
        id: "b4",
        title: "Nonaktif",
        kind: "expense",
        amount: 100_000,
        frequency: "monthly",
        nextDueDate: "2026-12-10",
        accountId: "acc-1",
        categoryId: null,
        note: "",
        isActive: false,
      },
    ];

    const due = getDueRecurringBills(bills, new Date("2026-12-20T08:00:00Z"));
    expect(due.map((b) => b.id)).toEqual(["b3", "b1"]);
  });

  it("creates, toggles, and computes stats & streak for saving challenges", () => {
    const ch = createSavingChallenge({
      title: "30 Hari",
      preset: "30day",
      stepCount: 10,
      amountPerStep: 20_000,
    });
    expect(ch.steps).toHaveLength(10);

    const step1 = toggleChallengeStep(ch, 1);
    expect(step1.deltaAmount).toBe(20_000);
    const step2 = toggleChallengeStep(step1.updated, 2);
    const step4 = toggleChallengeStep(step2.updated, 4);

    const stats = computeChallengeStats(step4.updated);
    expect(stats.completedCount).toBe(3);
    expect(stats.savedAmount).toBe(60_000);
    expect(stats.targetAmount).toBe(200_000);
    expect(stats.percent).toBe(30);
    expect(stats.streak).toBe(2);

    const undo = toggleChallengeStep(step4.updated, 2);
    expect(undo.deltaAmount).toBe(-20_000);
  });

  it("builds progressive 52-week saving challenge totals accurately", () => {
    const ch = createSavingChallenge({
      title: "52 Minggu",
      preset: "52week",
      stepCount: 52,
      amountPerStep: 10_000,
      progressive: true,
    });
    const stats = computeChallengeStats(ch);
    // 10_000 * (52 * 53 / 2) = 13_780_000
    expect(stats.targetAmount).toBe(13_780_000);
  });

  it("builds WhatsApp monthly recap text respecting privacy toggle", () => {
    const visible = buildMonthlyRecapWhatsappText({
      monthLabel: "Desember 2026",
      healthScore: 86,
      healthGrade: "Sangat Sehat",
      savingsRate: 32,
      incomeFormatted: "Rp 10.000.000",
      expenseFormatted: "Rp 6.800.000",
      netFormatted: "Rp 3.200.000",
      topCategoryName: "Makan",
      hideAmounts: false,
    });
    expect(visible).toContain("Rp 10.000.000");
    expect(visible).toContain("86/100");

    const hidden = buildMonthlyRecapWhatsappText({
      monthLabel: "Desember 2026",
      healthScore: 86,
      healthGrade: "Sangat Sehat",
      savingsRate: 32,
      incomeFormatted: "Rp 10.000.000",
      expenseFormatted: "Rp 6.800.000",
      netFormatted: "Rp 3.200.000",
      topCategoryName: "Makan",
      hideAmounts: true,
    });
    expect(hidden).not.toContain("Rp 10.000.000");
    expect(hidden).toContain("32%");
  });
});
