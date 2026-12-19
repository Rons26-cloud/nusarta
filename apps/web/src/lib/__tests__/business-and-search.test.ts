import { describe, expect, it } from "vitest";
import {
  buildProfitLossReportHtml,
  computeBusinessProfitLoss,
  computeSharedWalletBalance,
  type BusinessEntry,
} from "../business-tools";

describe("business UMKM profit/loss & shared wallets", () => {
  it("computes revenue, COGS, gross profit, operating expense, net profit, and margin", () => {
    const entries: BusinessEntry[] = [
      { id: "1", entryType: "revenue", title: "Penjualan Kopi", amount: 10_000_000, category: "Penjualan", note: "", occurredOn: "2026-12-10" },
      { id: "2", entryType: "cogs", title: "Biji Kopi & Susu", amount: 3_500_000, category: "Bahan Baku", note: "", occurredOn: "2026-12-11" },
      { id: "3", entryType: "operating_expense", title: "Listrik & Sewa", amount: 2_500_000, category: "Operasional", note: "", occurredOn: "2026-12-12" },
    ];
    const summary = computeBusinessProfitLoss(entries);
    expect(summary.totalRevenue).toBe(10_000_000);
    expect(summary.totalCogs).toBe(3_500_000);
    expect(summary.grossProfit).toBe(6_500_000);
    expect(summary.totalOperatingExpense).toBe(2_500_000);
    expect(summary.netProfit).toBe(4_000_000);
    expect(summary.netMarginPercent).toBe(40);

    const html = buildProfitLossReportHtml({
      businessName: "Kedai <script>alert(1)</script> Kopi",
      ownerEmail: "owner@nusarta.id",
      entries,
      summary,
    });
    expect(html).toContain("Laporan Laba Rugi");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("computes shared family/community wallet balances", () => {
    const res = computeSharedWalletBalance([
      { id: "e1", actorName: "Rony", kind: "income", amount: 3_000_000, title: "Iuran Bulanan", note: "", occurredAt: "2026-12-01T00:00:00Z" },
      { id: "e2", actorName: "Pasangan", kind: "income", amount: 2_000_000, title: "Iuran Bulanan", note: "", occurredAt: "2026-12-02T00:00:00Z" },
      { id: "e3", actorName: "Rony", kind: "expense", amount: 1_250_000, title: "Belanja Bulanan", note: "", occurredAt: "2026-12-05T00:00:00Z" },
    ]);
    expect(res.totalIncome).toBe(5_000_000);
    expect(res.totalExpense).toBe(1_250_000);
    expect(res.balance).toBe(3_750_000);
  });
});
