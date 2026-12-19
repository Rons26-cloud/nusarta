import { describe, expect, it } from "vitest";
import type { Account, Budget, Category, Transaction } from "../finance-types";
import {
  advanceScheduleDate,
  buildPrintableReportHtml,
  computeBudgetAlerts,
  computeMonthlyInsight,
  getBillUrgency,
  parseReceiptOrNotificationText,
} from "../smart-features";

const CATEGORIES: Category[] = [
  { id: "cat-food", user_id: "u1", name: "Makanan & Minuman", kind: "expense", icon: "utensils", color: "#E67E22", is_default: true, is_archived: false, created_at: "2026-12-01T00:00:00Z" },
  { id: "cat-shop", user_id: "u1", name: "Belanja", kind: "expense", icon: "bag", color: "#9B59B6", is_default: true, is_archived: false, created_at: "2026-12-01T00:00:00Z" },
  { id: "cat-sal", user_id: "u1", name: "Gaji", kind: "income", icon: "briefcase", color: "#0B6E4F", is_default: true, is_archived: false, created_at: "2026-12-01T00:00:00Z" },
];

describe("smart-features utilities", () => {
  it("flags 80% warning and 100%+ exceeded budget alerts while ignoring safe budgets", () => {
    const now = new Date("2026-12-19T10:00:00Z");
    const budgets: Budget[] = [
      { id: "b1", user_id: "u1", category_id: "cat-food", period: "monthly", amount: 1_000_000, alert_threshold: 80, created_at: now.toISOString(), updated_at: now.toISOString() },
      { id: "b2", user_id: "u1", category_id: "cat-shop", period: "monthly", amount: 500_000, alert_threshold: 80, created_at: now.toISOString(), updated_at: now.toISOString() },
    ];
    const txs: Transaction[] = [
      { id: "t1", user_id: "u1", account_id: "a1", category_id: "cat-food", kind: "expense", source: "manual", amount: 850_000, title: "Makan", note: null, status: "posted", occurred_at: "2026-12-10T10:00:00Z", created_at: "2026-12-10T10:00:00Z", updated_at: "2026-12-10T10:00:00Z" },
      { id: "t2", user_id: "u1", account_id: "a1", category_id: "cat-shop", kind: "expense", source: "manual", amount: 600_000, title: "Belanja", note: null, status: "posted", occurred_at: "2026-12-12T10:00:00Z", created_at: "2026-12-12T10:00:00Z", updated_at: "2026-12-12T10:00:00Z" },
    ];
    const alerts = computeBudgetAlerts(budgets, txs, CATEGORIES, now);
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toMatchObject({ categoryId: "cat-shop", level: "exceeded", percent: 120 });
    expect(alerts[1]).toMatchObject({ categoryId: "cat-food", level: "warning", percent: 85 });
  });

  it("computes monthly spending delta and top category insight", () => {
    const now = new Date("2026-12-19T10:00:00Z");
    const txs: Transaction[] = [
      { id: "t1", user_id: "u1", account_id: "a1", category_id: "cat-food", kind: "expense", source: "manual", amount: 800_000, title: "Makan Des", note: null, status: "posted", occurred_at: "2026-12-05T10:00:00Z", created_at: "2026-12-05T10:00:00Z", updated_at: "2026-12-05T10:00:00Z" },
      { id: "t2", user_id: "u1", account_id: "a1", category_id: "cat-food", kind: "expense", source: "manual", amount: 1_000_000, title: "Makan Nov", note: null, status: "posted", occurred_at: "2026-11-15T10:00:00Z", created_at: "2026-11-15T10:00:00Z", updated_at: "2026-11-15T10:00:00Z" },
    ];
    const insight = computeMonthlyInsight(txs, CATEGORIES, now);
    expect(insight.deltaPercent).toBe(-20);
    expect(insight.isSavingMore).toBe(true);
    expect(insight.topCategoryName).toBe("Makanan & Minuman");
    expect(insight.topCategoryAmount).toBe(800_000);
  });

  it("parses Indonesian QRIS/bank notifications with ending balance and ignores OTP messages", () => {
    const qris = parseReceiptOrNotificationText(
      "Pembayaran QRIS di Kopi Kenangan sebesar Rp 32.000 melalui SeaBank berhasil. Saldo akhir Rp 2.468.000",
      CATEGORIES,
    );
    expect(qris).not.toBeNull();
    expect(qris?.kind).toBe("expense");
    expect(qris?.amount).toBe(32_000);
    expect(qris?.institution).toBe("SeaBank");
    expect(qris?.detectedBalance).toBe(2_468_000);

    const income = parseReceiptOrNotificationText(
      "BCA: Transfer masuk diterima dari PT Nusantara sebesar Rp 5.500.000",
      CATEGORIES,
    );
    expect(income?.kind).toBe("income");
    expect(income?.amount).toBe(5_500_000);
    expect(income?.institution).toBe("BCA");

    const otp = parseReceiptOrNotificationText(
      "Kode OTP Anda adalah 482910 untuk transaksi Rp 500.000. Jangan berikan kode rahasia ini ke siapa pun.",
      CATEGORIES,
    );
    expect(otp).toBeNull();
  });

  it("advances recurring schedules and classifies due urgency", () => {
    expect(advanceScheduleDate("2026-12-19", "weekly")).toBe("2026-12-26");
    expect(advanceScheduleDate("2026-12-19", "monthly")).toBe("2027-01-19");
    const now = new Date("2026-12-19T08:00:00Z");
    expect(getBillUrgency("2026-12-18", now)).toBe("overdue");
    expect(getBillUrgency("2026-12-21", now)).toBe("due_soon");
    expect(getBillUrgency("2026-12-30", now)).toBe("scheduled");
  });

  it("generates XSS-safe printable NUSARTA PDF HTML report", () => {
    const accounts: Account[] = [
      { id: "a1", user_id: "u1", name: "BCA Utama", type: "bank", balance: 5_000_000, opening_balance: 5_000_000, currency_code: "IDR", is_archived: false, is_primary: true, institution_id: null, display_name: null, masked_account_number: null, last_four: null, connection_type: "manual", connection_status: "manual", last_synced_at: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" },
    ];
    const txs: Transaction[] = [
      { id: "t1", user_id: "u1", account_id: "a1", category_id: "cat-food", kind: "expense", source: "manual", amount: 50_000, title: "<script>alert(1)</script> Bakso", note: null, status: "posted", occurred_at: "2026-12-19T10:00:00Z", created_at: "2026-12-19T10:00:00Z", updated_at: "2026-12-19T10:00:00Z" },
    ];
    const html = buildPrintableReportHtml({
      userName: "Rony <Saputra>",
      userEmail: "rony@example.com",
      periodLabel: "Bulan Ini",
      totalIncome: 1_000_000,
      totalExpense: 50_000,
      net: 950_000,
      savingsRate: 95,
      breakdown: [{ name: "Makanan & Minuman", color: "#E67E22", amount: 50_000 }],
      transactions: txs,
      accounts,
      categories: CATEGORIES,
    });
    expect(html).toContain("Laporan Keuangan Resmi");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});
