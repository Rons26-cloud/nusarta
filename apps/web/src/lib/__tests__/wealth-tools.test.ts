import { describe, expect, it } from "vitest";
import type { Account, Transaction } from "../finance-types";
import type { DebtRecord } from "../smart-features";
import {
  buildCashflowCalendar,
  calculateEmergencyFund,
  calculateLoanInstallment,
  calculateZakatMaal,
  computeNetWorthSummary,
  type AssetRecord,
} from "../wealth-tools";

describe("wealth, calendar, and Indonesian financial calculators", () => {
  it("computes Net Worth accurately from cash, investments, receivables, and payables", () => {
    const accounts: Account[] = [
      { id: "a1", user_id: "u1", name: "BCA", type: "bank", balance: 10_000_000, opening_balance: 10_000_000, currency_code: "IDR", is_archived: false, is_primary: true, institution_id: null, display_name: null, masked_account_number: null, last_four: null, connection_type: "manual", connection_status: "manual", last_synced_at: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" },
      { id: "a2", user_id: "u1", name: "Arsip", type: "cash", balance: 5_000_000, opening_balance: 5_000_000, currency_code: "IDR", is_archived: true, is_primary: false, institution_id: null, display_name: null, masked_account_number: null, last_four: null, connection_type: "manual", connection_status: "manual", last_synced_at: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" },
    ];
    const assets: AssetRecord[] = [
      { id: "as1", assetType: "gold", name: "Emas Antam", institution: "Pegadaian", units: 10, unitLabel: "gram", purchaseValue: 12_000_000, currentValue: 15_000_000, note: "", updatedAt: "2026-12-19T00:00:00Z" },
    ];
    const debts: DebtRecord[] = [
      { id: "d1", kind: "receivable", personName: "Budi", amount: 2_000_000, paidAmount: 500_000, dueDate: null, note: "", status: "open", createdAt: "2026-12-01T00:00:00Z" },
      { id: "d2", kind: "payable", personName: "Kartu Kredit", amount: 3_000_000, paidAmount: 0, dueDate: null, note: "", status: "open", createdAt: "2026-12-01T00:00:00Z" },
    ];

    const summary = computeNetWorthSummary(accounts, assets, debts);
    expect(summary.liquidCash).toBe(10_000_000);
    expect(summary.totalAssets).toBe(15_000_000);
    expect(summary.assetGainLoss).toBe(3_000_000);
    expect(summary.assetGainPercent).toBe(25);
    expect(summary.totalReceivables).toBe(1_500_000);
    expect(summary.totalPayables).toBe(3_000_000);
    expect(summary.netWorth).toBe(23_500_000);
  });

  it("buckets transactions into a Monday-first monthly cashflow calendar grid", () => {
    const txs: Transaction[] = [
      { id: "t1", user_id: "u1", account_id: "a1", category_id: null, kind: "income", source: "manual", amount: 8_000_000, title: "Gaji", note: null, status: "posted", occurred_at: "2026-12-15T09:00:00", created_at: "2026-12-15T09:00:00", updated_at: "2026-12-15T09:00:00" },
      { id: "t2", user_id: "u1", account_id: "a1", category_id: null, kind: "expense", source: "manual", amount: 250_000, title: "Belanja", note: null, status: "posted", occurred_at: "2026-12-15T12:00:00", created_at: "2026-12-15T12:00:00", updated_at: "2026-12-15T12:00:00" },
    ];
    const grid = buildCashflowCalendar(2026, 11, txs); // December 2026
    expect(grid.length === 35 || grid.length === 42).toBe(true);
    const dec15 = grid.find((c) => c.dateKey === "2026-12-15");
    expect(dec15?.income).toBe(8_000_000);
    expect(dec15?.expense).toBe(250_000);
    expect(dec15?.transactions).toHaveLength(2);
  });

  it("calculates Zakat Maal (85g gold nisab, 2.5%), Emergency Fund, and Loan Installment", () => {
    const zakatAbove = calculateZakatMaal({
      liquidCash: 100_000_000,
      goldAndAssets: 60_000_000,
      receivables: 0,
      shortTermDebts: 10_000_000,
      goldPricePerGram: 1_500_000,
    });
    expect(zakatAbove.nisabAmount).toBe(127_500_000);
    expect(zakatAbove.isWajibZakat).toBe(true);
    expect(zakatAbove.zakatAnnual).toBe(3_750_000);

    const zakatBelow = calculateZakatMaal({
      liquidCash: 20_000_000,
      goldAndAssets: 0,
      receivables: 0,
      shortTermDebts: 0,
      goldPricePerGram: 1_500_000,
    });
    expect(zakatBelow.isWajibZakat).toBe(false);
    expect(zakatBelow.zakatAnnual).toBe(0);

    const ef = calculateEmergencyFund({
      monthlyExpense: 5_000_000,
      dependents: 1,
      isFreelance: false,
      currentLiquidBalance: 22_500_000,
    });
    expect(ef.recommendedMonths).toBe(9);
    expect(ef.targetAmount).toBe(45_000_000);
    expect(ef.progressPercent).toBe(50);

    const loan = calculateLoanInstallment({
      principal: 120_000_000,
      annualInterestPct: 0,
      tenureMonths: 12,
      monthlyIncome: 30_000_000,
    });
    expect(loan.monthlyInstallment).toBe(10_000_000);
    expect(loan.totalInterest).toBe(0);
    expect(loan.isHealthyRatio).toBe(false); // 33.3% > 30%
  });
});
