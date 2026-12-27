import { describe, expect, it } from "vitest";
import {
  buildGoogleSheetsCsv,
  buildGoogleSheetsPayload,
  buildGoogleSheetsTsv,
  isValidGoogleAppsScriptUrl,
  isValidGoogleSheetUrl,
  NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE,
  sanitizeSpreadsheetCell,
} from "../google-sheets-sync";

describe("Google Sheets Sync Engine", () => {
  it("allows ONLY official HTTPS Google Apps Script Web App URLs and blocks SSRF targets", () => {
    expect(
      isValidGoogleAppsScriptUrl(
        "https://script.google.com/macros/s/AKfycbx1234567890abcdefghijkLMNOP/exec",
      ),
    ).toBe(true);

    // SSRF & malformed rejections
    expect(isValidGoogleAppsScriptUrl("http://script.google.com/macros/s/AKfycbx1234567890abcdefghijk/exec")).toBe(false);
    expect(isValidGoogleAppsScriptUrl("https://localhost:3000/macros/s/abc/exec")).toBe(false);
    expect(isValidGoogleAppsScriptUrl("http://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isValidGoogleAppsScriptUrl("https://evil.example.com/macros/s/AKfycbx1234567890abcdefghijk/exec")).toBe(false);
    expect(isValidGoogleAppsScriptUrl("https://script.google.com/macros/s/short/exec")).toBe(false);
  });

  it("validates optional Google Sheet URLs", () => {
    expect(isValidGoogleSheetUrl("")).toBe(true);
    expect(
      isValidGoogleSheetUrl("https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"),
    ).toBe(true);
    expect(isValidGoogleSheetUrl("https://evil.com/spreadsheets/d/1234567890123456")).toBe(false);
  });

  it("neutralizes spreadsheet formula injection in cells", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell("@IMPORTXML()")).toBe("'@IMPORTXML()");
    expect(sanitizeSpreadsheetCell("Belanja Bulanan")).toBe("Belanja Bulanan");
  });

  it("builds structured Ringkasan/Akun/Transaksi payload, UTF-8 BOM CSV, and clipboard TSV", () => {
    const payload = buildGoogleSheetsPayload({
      workspaceName: "PT Nusantara Jaya",
      currency: "IDR",
      accounts: [
        {
          id: "a1",
          user_id: "u1",
          name: "BCA Bisnis",
          display_name: "BCA Bisnis",
          type: "bank",
          balance: 10_000_000,
          opening_balance: 5_000_000,
          currency_code: "IDR",
          is_archived: false,
          institution_id: null,
          masked_account_number: null,
          last_four: null,
          is_primary: true,
          connection_type: "manual",
          connection_status: "manual",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ],
      categories: [
        {
          id: "c1",
          user_id: "u1",
          name: "Penjualan",
          kind: "income",
          icon: null,
          color: null,
          is_default: true,
          is_archived: false,
          created_at: "2026-12-01T00:00:00Z",
        },
      ],
      transactions: [
        {
          id: "t1",
          user_id: "u1",
          account_id: "a1",
          category_id: "c1",
          kind: "income",
          source: "manual",
          amount: 2_500_000,
          title: "Invoice #001, Klien A",
          note: "Lunas",
          status: "completed",
          occurred_at: "2026-12-27T08:00:00Z",
          created_at: "2026-12-27T08:00:00Z",
          updated_at: "2026-12-27T08:00:00Z",
        },
      ],
    });

    expect(payload.summary.totalBalance).toBe(10_000_000);
    expect(payload.summary.totalIncome).toBe(2_500_000);
    expect(payload.summary.netCashFlow).toBe(2_500_000);
    expect(payload.transactions[0].category).toBe("Penjualan");

    const csv = buildGoogleSheetsCsv(payload);
    expect(csv.startsWith("\uFEFFTanggal,Jenis,Judul")).toBe(true);
    expect(csv).toContain('"Invoice #001, Klien A"');

    const tsv = buildGoogleSheetsTsv(payload);
    expect(tsv).toContain("Tanggal\tJenis\tJudul");
    expect(tsv).toContain("2500000");

    expect(NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE).toContain("function doPost(e)");
    expect(NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE).toContain("Ringkasan");
    expect(NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE).toContain("Transaksi");
  });
});
