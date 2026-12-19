import { describe, expect, it } from "vitest";
import type { Account, Category } from "../finance-types";
import { convertCurrency, getExchangeRate, getFxRatesSnapshot } from "../fx-rates";
import {
  buildSplitBillWhatsappMessage,
  buildWhatsappUrl,
  calculateSplitBill,
  normalizeWhatsappPhone,
} from "../split-bill";
import { computeUmkmTaxSummary, UMKM_ANNUAL_EXEMPTION_IDR } from "../tax-summary";
import { parseSpokenAmount, parseVoiceTransaction } from "../voice-and-receipt";

describe("NUSARTA Pro Features Suite (FX, Split Bill, Voice, UMKM Tax)", () => {
  it("converts between any world currencies accurately using FX rates", () => {
    const table = getFxRatesSnapshot();
    const usdToIdr = convertCurrency(10, "USD", "IDR", table);
    expect(usdToIdr).toBeGreaterThan(100_000);
    expect(convertCurrency(50_000, "IDR", "IDR", table)).toBe(50_000);
    expect(getExchangeRate("EUR", "USD", table)).toBeGreaterThan(1);
    const roundTrip = convertCurrency(
      convertCurrency(1000, "SGD", "JPY", table),
      "JPY",
      "SGD",
      table,
    );
    expect(Math.round(roundTrip)).toBe(1000);
  });

  it("calculates equal and custom split bills with tax/service and builds valid WhatsApp links", () => {
    const res = calculateSplitBill({
      title: "Makan Malam",
      subtotal: 200_000,
      taxPercent: 10,
      servicePercent: 5,
      mode: "equal",
      participants: [
        { id: "1", name: "Rony", phone: "08123456789", paid: true },
        { id: "2", name: "Budi", phone: "0856111222", paid: false },
        { id: "3", name: "Siti", phone: "", paid: false },
      ],
    });
    expect(res.grandTotal).toBe(230_000);
    expect(res.shares).toHaveLength(3);
    expect(res.shares.reduce((s, x) => s + x.amount, 0)).toBe(230_000);
    expect(normalizeWhatsappPhone("0812-3456-789")).toBe("628123456789");

    const msg = buildSplitBillWhatsappMessage("Makan Malam", res, (n) => `Rp ${n}`, "BCA 1234");
    expect(msg).toContain("Makan Malam");
    expect(msg).toContain("Budi");
    const url = buildWhatsappUrl(msg, "0856111222");
    expect(url.startsWith("https://wa.me/62856111222?text=")).toBe(true);
  });

  it("parses spoken Indonesian and English voice transaction phrases cleanly", () => {
    expect(parseSpokenAmount("Beli kopi 32 ribu")).toBe(32_000);
    expect(parseSpokenAmount("Terima gaji 8,5 juta")).toBe(8_500_000);
    expect(parseSpokenAmount("Bayar listrik 250rb")).toBe(250_000);

    const accounts = [
      { id: "acc-1", name: "GoPay", is_archived: false },
      { id: "acc-2", name: "BCA", is_archived: false },
    ] as unknown as Account[];
    const categories = [
      { id: "cat-food", name: "Makanan & Minuman", kind: "expense", is_archived: false },
      { id: "cat-salary", name: "Gaji", kind: "income", is_archived: false },
    ] as unknown as Category[];

    const parsedExpense = parseVoiceTransaction(
      "Beli kopi Kenangan 32 ribu pakai GoPay",
      accounts,
      categories,
    );
    expect(parsedExpense?.kind).toBe("expense");
    expect(parsedExpense?.amount).toBe(32_000);
    expect(parsedExpense?.accountId).toBe("acc-1");

    const parsedIncome = parseVoiceTransaction(
      "Terima gaji 8,5 juta masuk BCA",
      accounts,
      categories,
    );
    expect(parsedIncome?.kind).toBe("income");
    expect(parsedIncome?.amount).toBe(8_500_000);
    expect(parsedIncome?.accountId).toBe("acc-2");
  });

  it("calculates Indonesian UMKM PPh Final 0.5% with Rp 500M annual exemption", () => {
    const exemptOnly = computeUmkmTaxSummary(
      [
        {
          id: "1",
          entryType: "revenue",
          title: "Penjualan",
          amount: 200_000_000,
          category: "Penjualan",
          note: "",
          occurredOn: "2026-03-10",
        },
      ],
      2026,
    );
    expect(exemptOnly.exemptRevenue).toBe(200_000_000);
    expect(exemptOnly.taxableRevenue).toBe(0);
    expect(exemptOnly.estimatedAnnualTax).toBe(0);

    const aboveThreshold = computeUmkmTaxSummary(
      [
        {
          id: "1",
          entryType: "revenue",
          title: "Penjualan Q1",
          amount: UMKM_ANNUAL_EXEMPTION_IDR,
          category: "Penjualan",
          note: "",
          occurredOn: "2026-03-10",
        },
        {
          id: "2",
          entryType: "revenue",
          title: "Penjualan Q2",
          amount: 100_000_000,
          category: "Penjualan",
          note: "",
          occurredOn: "2026-06-10",
        },
      ],
      2026,
    );
    expect(aboveThreshold.taxableRevenue).toBe(100_000_000);
    expect(aboveThreshold.estimatedAnnualTax).toBe(500_000);
  });
});
