// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isValidPinFormat, hashPin } from "../pin-lock";
import {
  parseBankNotificationText,
  parseCsvTransactions,
  parseFlexibleAmount,
  parseFlexibleDate,
  suggestCategory,
} from "../smart-categorizer";
import type { Category } from "../finance-types";

const SAMPLE_CATEGORIES: Category[] = [
  {
    id: "cat-salary",
    user_id: "u1",
    name: "Gaji",
    kind: "income",
    icon: null,
    color: "#0B6E4F",
    is_default: true,
    is_archived: false,
    created_at: "2026-09-01T00:00:00Z",
  },
  {
    id: "cat-food",
    user_id: "u1",
    name: "Makanan & Minuman",
    kind: "expense",
    icon: null,
    color: "#C0392B",
    is_default: true,
    is_archived: false,
    created_at: "2026-09-01T00:00:00Z",
  },
  {
    id: "cat-transport",
    user_id: "u1",
    name: "Transportasi",
    kind: "expense",
    icon: null,
    color: "#2980B9",
    is_default: true,
    is_archived: false,
    created_at: "2026-09-01T00:00:00Z",
  },
  {
    id: "cat-util",
    user_id: "u1",
    name: "Tagihan & Utilitas",
    kind: "expense",
    icon: null,
    color: "#F39C12",
    is_default: true,
    is_archived: false,
    created_at: "2026-09-01T00:00:00Z",
  },
];

describe("PIN 6-digit validation & PBKDF2 hashing", () => {
  it("accepts only exact 6 numeric digits", () => {
    expect(isValidPinFormat("123456")).toBe(true);
    expect(isValidPinFormat("000000")).toBe(true);
    expect(isValidPinFormat("12345")).toBe(false);
    expect(isValidPinFormat("1234567")).toBe(false);
    expect(isValidPinFormat("12a456")).toBe(false);
  });

  it("derives deterministic PBKDF2 hash per salt and differs across salts", async () => {
    const saltA = btoa("0123456789abcdef");
    const saltB = btoa("fedcba9876543210");
    const h1 = await hashPin("654321", saltA);
    const h2 = await hashPin("654321", saltA);
    const h3 = await hashPin("654321", saltB);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain("654321");
  });
});

describe("Smart categorizer & CSV parser (V2 Smart Finance)", () => {
  it("suggests Indonesian categories from merchant keywords", () => {
    expect(suggestCategory("GoFood Ayam Geprek", "expense", SAMPLE_CATEGORIES)?.id).toBe("cat-food");
    expect(suggestCategory("Pertamina Pertamax", "expense", SAMPLE_CATEGORIES)?.id).toBe("cat-transport");
    expect(suggestCategory("Token Listrik PLN", "expense", SAMPLE_CATEGORIES)?.id).toBe("cat-util");
    expect(suggestCategory("Gaji Bulanan", "income", SAMPLE_CATEGORIES)?.id).toBe("cat-salary");
  });

  it("parses flexible IDR & US monetary formats", () => {
    expect(parseFlexibleAmount("Rp 150.000")).toBe(150000);
    expect(parseFlexibleAmount("Rp 1.250.000,50")).toBe(1250000.5);
    expect(parseFlexibleAmount("-45000")).toBe(-45000);
    expect(parseFlexibleAmount("1,200.25")).toBe(1200.25);
  });

  it("parses DD/MM/YYYY and ISO dates", () => {
    expect(parseFlexibleDate("12/09/2026")).toContain("2026-09-12");
    expect(parseFlexibleDate("2026-09-10")).toContain("2026-09-10");
  });

  it("parses CSV statements and auto-assigns categories", () => {
    const csv = [
      "Tanggal,Jenis,Judul,Jumlah,Catatan",
      "10/09/2026,income,Gaji Bulanan,Rp 8.500.000,Payroll",
      "11/09/2026,expense,GoFood Makan Siang,Rp 48.000,Ayam bakar",
      "12/09/2026,expense,Isi Bensin Pertamina,100.000,Motor",
    ].join("\n");

    const parsed = parseCsvTransactions(csv, SAMPLE_CATEGORIES);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({ kind: "income", amount: 8500000, suggestedCategoryId: "cat-salary" });
    expect(parsed[1]).toMatchObject({ kind: "expense", amount: 48000, suggestedCategoryId: "cat-food" });
    expect(parsed[2]).toMatchObject({ kind: "expense", amount: 100000, suggestedCategoryId: "cat-transport" });
  });

  it("parses Indonesian bank/e-wallet notifications and ignores OTP codes", () => {
    const incoming = parseBankNotificationText(
      "BCA: Transfer masuk Rp 2.500.000 dari Gaji Bulanan. Saldo akhir Rp 11.200.000",
      SAMPLE_CATEGORIES,
    );
    expect(incoming).toMatchObject({
      institution: "BCA",
      kind: "income",
      amount: 2500000,
      detectedBalance: 11200000,
      suggestedCategoryId: "cat-salary",
    });

    const qris = parseBankNotificationText(
      "GoPay: Pembayaran QRIS Rp 48.000 di GoFood Ayam Geprek berhasil.",
      SAMPLE_CATEGORIES,
    );
    expect(qris).toMatchObject({
      institution: "GoPay",
      kind: "expense",
      amount: 48000,
      suggestedCategoryId: "cat-food",
    });

    const otp = parseBankNotificationText(
      "Kode OTP transaksi Rp 500.000 adalah 123456. Jangan berikan kepada siapa pun.",
      SAMPLE_CATEGORIES,
    );
    expect(otp).toBeNull();
  });
});
