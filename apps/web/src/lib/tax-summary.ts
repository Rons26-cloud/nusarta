import type { BusinessEntry } from "./business-tools";
import { formatIdr } from "./finance-api";
import type { Account } from "./finance-types";
import type { AssetRecord } from "./wealth-tools";

/**
 * Indonesian UMKM PPh Final 0.5% (PP 55/2022) calculator:
 * Individual UMKM taxpayers are exempt on the first Rp 500,000,000 of annual gross revenue.
 */
export const UMKM_ANNUAL_EXEMPTION_IDR = 500_000_000;
export const UMKM_TAX_RATE = 0.005;

export interface UmkmTaxSummary {
  year: number;
  annualRevenue: number;
  exemptRevenue: number;
  taxableRevenue: number;
  estimatedAnnualTax: number;
  monthlyBreakdown: Array<{
    month: string;
    revenue: number;
    cumulativeRevenue: number;
    taxDue: number;
  }>;
}

export function computeUmkmTaxSummary(entries: BusinessEntry[], year = new Date().getFullYear()): UmkmTaxSummary {
  const byMonth = new Map<string, number>();
  for (const e of entries) {
    if (e.entryType !== "revenue") continue;
    const d = new Date(`${e.occurredOn}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.getUTCFullYear() !== year) continue;
    const key = `${year}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + e.amount);
  }

  const sortedMonths = Array.from(byMonth.keys()).sort();
  let cumulative = 0;
  let totalTax = 0;
  const monthlyBreakdown: UmkmTaxSummary["monthlyBreakdown"] = [];

  for (const month of sortedMonths) {
    const rev = byMonth.get(month) ?? 0;
    const prevCum = cumulative;
    cumulative += rev;
    const prevTaxable = Math.max(0, prevCum - UMKM_ANNUAL_EXEMPTION_IDR);
    const nextTaxable = Math.max(0, cumulative - UMKM_ANNUAL_EXEMPTION_IDR);
    const monthTaxable = Math.max(0, nextTaxable - prevTaxable);
    const taxDue = Math.round(monthTaxable * UMKM_TAX_RATE);
    totalTax += taxDue;
    monthlyBreakdown.push({
      month,
      revenue: rev,
      cumulativeRevenue: cumulative,
      taxDue,
    });
  }

  const exemptRevenue = Math.min(cumulative, UMKM_ANNUAL_EXEMPTION_IDR);
  const taxableRevenue = Math.max(0, cumulative - UMKM_ANNUAL_EXEMPTION_IDR);

  return {
    year,
    annualRevenue: cumulative,
    exemptRevenue,
    taxableRevenue,
    estimatedAnnualTax: totalTax,
    monthlyBreakdown,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSptAssetReportHtml(params: {
  ownerName: string;
  year: number;
  accounts: Account[];
  assets: AssetRecord[];
  totalDebt: number;
}): string {
  const activeAccounts = params.accounts.filter((a) => !a.is_archived);
  const accountRows = activeAccounts
    .map(
      (a) =>
        `<tr><td>Kas / Rekening</td><td>${escapeHtml(a.display_name || a.name)}</td><td style="text-align:right;font-weight:600">${escapeHtml(formatIdr(a.balance, a.currency_code))}</td></tr>`,
    )
    .join("");
  const assetRows = params.assets
    .map(
      (a) =>
        `<tr><td>${escapeHtml(a.assetType.toUpperCase())}</td><td>${escapeHtml(a.name)}</td><td style="text-align:right;font-weight:600">${escapeHtml(formatIdr(a.currentValue))}</td></tr>`,
    )
    .join("");

  const totalCash = activeAccounts.reduce((s, a) => s + a.balance, 0);
  const totalAssets = params.assets.reduce((s, a) => s + a.currentValue, 0);

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Rekap Harta & Kewajiban ${params.year} — NUSARTA</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #10231D; margin: 0; padding: 28px; }
    .header { background: #042A21; color: #fff; padding: 20px 24px; border-radius: 16px; border-bottom: 4px solid #D9A93B; display: flex; justify-content: space-between; align-items: center; }
    h2 { font-size: 14px; margin: 22px 0 8px; color: #042A21; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #E5ECE8; padding: 8px 6px; text-align: left; }
    th { background: #F4F7F5; color: #4A5E57; }
    .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; }
    .box { border: 1px solid #DCE6E0; border-radius: 12px; padding: 12px; background: #F9FBF9; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:18px;font-weight:900">NUSARTA</div>
      <div style="font-size:12px;color:#CFE0D7">Rekap Daftar Harta &amp; Kewajiban Tahun ${params.year}</div>
    </div>
    <div style="text-align:right;font-size:12px;color:#CFE0D7">${escapeHtml(params.ownerName)}</div>
  </div>
  <div class="summary">
    <div class="box"><div style="font-size:11px;color:#5A6B66">Kas &amp; Rekening</div><div style="font-size:16px;font-weight:800;margin-top:4px">${escapeHtml(formatIdr(totalCash))}</div></div>
    <div class="box"><div style="font-size:11px;color:#5A6B66">Aset &amp; Investasi</div><div style="font-size:16px;font-weight:800;margin-top:4px">${escapeHtml(formatIdr(totalAssets))}</div></div>
    <div class="box"><div style="font-size:11px;color:#5A6B66">Total Kewajiban / Hutang</div><div style="font-size:16px;font-weight:800;color:#C0392B;margin-top:4px">${escapeHtml(formatIdr(params.totalDebt))}</div></div>
  </div>
  <h2>Daftar Harta Akhir Tahun</h2>
  <table>
    <thead><tr><th>Kategori</th><th>Nama Harta</th><th style="text-align:right">Nilai</th></tr></thead>
    <tbody>${accountRows}${assetRows}</tbody>
  </table>
</body>
</html>`;
}
