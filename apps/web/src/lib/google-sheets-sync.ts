/**
 * NUSARTA Optional Google Sheets Integration Engine:
 * - SSRF-safe validation for Google Apps Script Web App URLs (`script.google.com/macros/s/.../exec`)
 * - Builds structured multi-sheet sync payloads (Ringkasan, Akun, Transaksi)
 * - Generates formula-injection-safe UTF-8 BOM CSV & clipboard TSV for 1-click paste into sheets.new
 * - Provides copy-paste Google Apps Script template so any user can connect their own Google Sheet
 *   for free without needing Google Cloud OAuth credentials.
 */

import type { Account, Category, Transaction } from "./finance-types";

export interface GoogleSheetsConnectionConfig {
  sheetName: string;
  sheetUrl: string;
  webhookUrl: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
  lastRowCount: number;
  lastStatus: "not_connected" | "connected" | "synced" | "error";
  lastError: string | null;
}

export interface GoogleSheetsSyncPayload {
  source: "NUSARTA";
  exportedAt: string;
  workspaceName: string;
  currency: string;
  summary: {
    totalBalance: number;
    totalIncome: number;
    totalExpense: number;
    netCashFlow: number;
    accountCount: number;
    transactionCount: number;
  };
  accounts: Array<{
    name: string;
    type: string;
    currency: string;
    balance: number;
  }>;
  transactions: Array<{
    date: string;
    kind: string;
    title: string;
    category: string;
    account: string;
    amount: number;
    currency: string;
    note: string;
  }>;
}

const GOOGLE_APPS_SCRIPT_EXEC_REGEX =
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;

const GOOGLE_SHEET_URL_REGEX =
  /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{15,120}(?:\/.*)?$/;

/**
 * Strictly validates that a webhook URL is an official HTTPS Google Apps Script Web App URL.
 * Blocks SSRF targets (localhost, private IPs, arbitrary third-party hosts, non-HTTPS).
 */
export function isValidGoogleAppsScriptUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 320) return false;
  if (!GOOGLE_APPS_SCRIPT_EXEC_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "script.google.com" &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

export function isValidGoogleSheetUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true; // optional field
  return GOOGLE_SHEET_URL_REGEX.test(trimmed);
}

/**
 * Neutralizes spreadsheet formula injection (CSV/TSV cells starting with =, +, -, @, tab, CR).
 */
export function sanitizeSpreadsheetCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvField(value: string | number | null | undefined): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildGoogleSheetsPayload(params: {
  workspaceName: string;
  currency: string;
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
}): GoogleSheetsSyncPayload {
  const activeAccounts = params.accounts.filter((a) => !a.is_archived);
  const accMap = new Map(params.accounts.map((a) => [a.id, a]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));

  const totalBalance = activeAccounts.reduce((s, a) => s + Number(a.balance || 0), 0);
  let totalIncome = 0;
  let totalExpense = 0;

  const txRows = params.transactions.slice(0, 1000).map((tx) => {
    const amt = Number(tx.amount || 0);
    if (tx.kind === "income") totalIncome += amt;
    else if (tx.kind === "expense") totalExpense += amt;
    const acc = accMap.get(tx.account_id);
    return {
      date: (tx.occurred_at || "").slice(0, 10),
      kind: tx.kind === "income" ? "Pemasukan" : tx.kind === "expense" ? "Pengeluaran" : "Transfer",
      title: sanitizeSpreadsheetCell(tx.title || tx.note || "Transaksi"),
      category: sanitizeSpreadsheetCell(
        tx.category_id ? (catMap.get(tx.category_id) ?? "Lainnya") : "Umum",
      ),
      account: sanitizeSpreadsheetCell(acc?.display_name || acc?.name || "Akun"),
      amount: amt,
      currency: acc?.currency_code || params.currency || "IDR",
      note: sanitizeSpreadsheetCell(tx.note || ""),
    };
  });

  return {
    source: "NUSARTA",
    exportedAt: new Date().toISOString(),
    workspaceName: sanitizeSpreadsheetCell(params.workspaceName || "NUSARTA"),
    currency: (params.currency || "IDR").toUpperCase(),
    summary: {
      totalBalance: Number(totalBalance.toFixed(2)),
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      netCashFlow: Number((totalIncome - totalExpense).toFixed(2)),
      accountCount: activeAccounts.length,
      transactionCount: txRows.length,
    },
    accounts: activeAccounts.map((a) => ({
      name: sanitizeSpreadsheetCell(a.display_name || a.name),
      type: a.type,
      currency: a.currency_code || params.currency || "IDR",
      balance: Number(a.balance || 0),
    })),
    transactions: txRows,
  };
}

/**
 * Generates UTF-8 BOM CSV ready to open cleanly in Google Sheets or Excel.
 */
export function buildGoogleSheetsCsv(payload: GoogleSheetsSyncPayload): string {
  const headers = [
    "Tanggal",
    "Jenis",
    "Judul",
    "Kategori",
    "Akun",
    "Nominal",
    "Mata Uang",
    "Catatan",
  ];
  const lines = [headers.join(",")];
  for (const tx of payload.transactions) {
    lines.push(
      [
        escapeCsvField(tx.date),
        escapeCsvField(tx.kind),
        escapeCsvField(tx.title),
        escapeCsvField(tx.category),
        escapeCsvField(tx.account),
        String(tx.amount),
        escapeCsvField(tx.currency),
        escapeCsvField(tx.note),
      ].join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}

/**
 * Generates clean tab-separated text (TSV) so users can Ctrl+V directly into cell A1 of sheets.new.
 */
export function buildGoogleSheetsTsv(payload: GoogleSheetsSyncPayload): string {
  const headers = ["Tanggal", "Jenis", "Judul", "Kategori", "Akun", "Nominal", "Mata Uang", "Catatan"];
  const cleanTab = (v: string | number) => String(v).replace(/[\t\r\n]+/g, " ");
  const lines = [headers.join("\t")];
  for (const tx of payload.transactions) {
    lines.push(
      [
        cleanTab(tx.date),
        cleanTab(tx.kind),
        cleanTab(tx.title),
        cleanTab(tx.category),
        cleanTab(tx.account),
        String(tx.amount),
        cleanTab(tx.currency),
        cleanTab(tx.note),
      ].join("\t"),
    );
  }
  return lines.join("\n");
}

/**
 * Ready-to-paste Google Apps Script template for user-owned Google Sheets auto-sync.
 */
export const NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Tab Ringkasan
    var sSum = ss.getSheetByName("Ringkasan") || ss.insertSheet("Ringkasan");
    sSum.clear();
    sSum.appendRow(["NUSARTA — Ringkasan Keuangan", data.workspaceName || "NUSARTA"]);
    sSum.appendRow(["Terakhir Sinkron", data.exportedAt || new Date().toISOString()]);
    sSum.appendRow(["Mata Uang", data.currency || "IDR"]);
    sSum.appendRow(["Total Saldo", data.summary.totalBalance || 0]);
    sSum.appendRow(["Total Pemasukan", data.summary.totalIncome || 0]);
    sSum.appendRow(["Total Pengeluaran", data.summary.totalExpense || 0]);
    sSum.appendRow(["Arus Kas Bersih", data.summary.netCashFlow || 0]);
    sSum.getRange("A1:B1").setFontWeight("bold");

    // 2. Tab Akun
    var sAcc = ss.getSheetByName("Akun") || ss.insertSheet("Akun");
    sAcc.clear();
    sAcc.appendRow(["Nama Akun", "Tipe", "Mata Uang", "Saldo"]);
    if (data.accounts && data.accounts.length) {
      var accRows = data.accounts.map(function(a) {
        return [a.name, a.type, a.currency, a.balance];
      });
      sAcc.getRange(2, 1, accRows.length, 4).setValues(accRows);
    }
    sAcc.getRange("A1:D1").setFontWeight("bold");

    // 3. Tab Transaksi
    var sTx = ss.getSheetByName("Transaksi") || ss.insertSheet("Transaksi");
    sTx.clear();
    sTx.appendRow(["Tanggal", "Jenis", "Judul", "Kategori", "Akun", "Nominal", "Mata Uang", "Catatan"]);
    if (data.transactions && data.transactions.length) {
      var txRows = data.transactions.map(function(t) {
        return [t.date, t.kind, t.title, t.category, t.account, t.amount, t.currency, t.note];
      });
      sTx.getRange(2, 1, txRows.length, 8).setValues(txRows);
    }
    sTx.getRange("A1:H1").setFontWeight("bold");

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, rows: (data.transactions || []).length })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}`;
