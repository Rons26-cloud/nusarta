import { formatDateId, formatIdr } from "./finance-api";

export type BusinessEntryType = "revenue" | "cogs" | "operating_expense";

export interface BusinessEntry {
  id: string;
  entryType: BusinessEntryType;
  title: string;
  amount: number;
  category: string;
  note: string;
  occurredOn: string; // YYYY-MM-DD
}

export interface ProfitLossSummary {
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  totalOperatingExpense: number;
  netProfit: number;
  netMarginPercent: number;
}

export function computeBusinessProfitLoss(entries: BusinessEntry[]): ProfitLossSummary {
  let totalRevenue = 0;
  let totalCogs = 0;
  let totalOperatingExpense = 0;

  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    if (e.entryType === "revenue") totalRevenue += amt;
    else if (e.entryType === "cogs") totalCogs += amt;
    else totalOperatingExpense += amt;
  }

  const grossProfit = totalRevenue - totalCogs;
  const netProfit = grossProfit - totalOperatingExpense;
  const netMarginPercent =
    totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0;

  return {
    totalRevenue,
    totalCogs,
    grossProfit,
    totalOperatingExpense,
    netProfit,
    netMarginPercent,
  };
}

export type SharedWalletRole = "owner" | "editor" | "viewer";

export interface SharedWalletMember {
  email: string;
  role: SharedWalletRole;
}

export interface SharedWalletEntry {
  id: string;
  actorName: string;
  kind: "income" | "expense";
  amount: number;
  title: string;
  note: string;
  occurredAt: string;
}

export interface SharedWallet {
  id: string;
  name: string;
  description: string;
  members: SharedWalletMember[];
  entries: SharedWalletEntry[];
  createdAt: string;
}

export function computeSharedWalletBalance(entries: SharedWalletEntry[]): {
  totalIncome: number;
  totalExpense: number;
  balance: number;
} {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    if (e.kind === "income") totalIncome += amt;
    else totalExpense += amt;
  }
  return { totalIncome, totalExpense, balance: totalIncome - totalExpense };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildProfitLossReportHtml(params: {
  businessName: string;
  ownerEmail: string;
  entries: BusinessEntry[];
  summary: ProfitLossSummary;
}): string {
  const generatedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const typeLabel: Record<BusinessEntryType, string> = {
    revenue: "Omzet / Penjualan",
    cogs: "Modal / HPP",
    operating_expense: "Biaya Operasional",
  };
  const rows = params.entries
    .slice(0, 200)
    .map((item) => {
      const color = item.entryType === "revenue" ? "#0B6E4F" : "#C0392B";
      const sign = item.entryType === "revenue" ? "+" : "-";
      return `<tr>
        <td>${escapeHtml(formatDateId(`${item.occurredOn}T00:00:00`))}</td>
        <td>${escapeHtml(typeLabel[item.entryType])}</td>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(item.category)}</td>
        <td style="text-align:right;font-weight:700;color:${color}">${sign} ${escapeHtml(formatIdr(item.amount))}</td>
      </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Laba Rugi UMKM — ${escapeHtml(params.businessName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #10231D; margin: 0; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: center; background: #042A21; color: #fff; padding: 20px 24px; border-radius: 16px; border-bottom: 4px solid #D9A93B; }
    .brand { font-size: 20px; font-weight: 900; }
    .brand span { color: #F1C75B; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 20px; }
    .kpi { border: 1px solid #DCE6E0; border-radius: 12px; padding: 14px; background: #F9FBF9; }
    .kpi-label { font-size: 11px; color: #5A6B66; }
    .kpi-val { font-size: 16px; font-weight: 800; margin-top: 6px; }
    h2 { font-size: 14px; margin: 22px 0 10px; color: #042A21; border-bottom: 1px solid #DCE6E0; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #F1F6F3; color: #042A21; padding: 8px 10px; border-bottom: 1px solid #CBD8D1; }
    td { padding: 8px 10px; border-bottom: 1px solid #EEF2F0; }
    .footer { margin-top: 22px; font-size: 10px; color: #6B8177; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">NUS<span>A</span>RT<span>A</span> · Mode Usaha UMKM</div>
      <div style="font-size:12px;color:#CFE0D7;margin-top:4px">Laporan Laba Rugi — ${escapeHtml(params.businessName)}</div>
    </div>
    <div style="text-align:right;font-size:11px;color:#CFE0D7">
      <div>${escapeHtml(params.ownerEmail)}</div>
      <div>Dicetak: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Omzet</div><div class="kpi-val" style="color:#0B6E4F">${escapeHtml(formatIdr(params.summary.totalRevenue))}</div></div>
    <div class="kpi"><div class="kpi-label">Laba Kotor (Omzet − HPP)</div><div class="kpi-val">${escapeHtml(formatIdr(params.summary.grossProfit))}</div></div>
    <div class="kpi"><div class="kpi-label">Biaya Operasional</div><div class="kpi-val" style="color:#C0392B">${escapeHtml(formatIdr(params.summary.totalOperatingExpense))}</div></div>
    <div class="kpi"><div class="kpi-label">Laba Bersih (${params.summary.netMarginPercent}%)</div><div class="kpi-val" style="color:${params.summary.netProfit >= 0 ? "#0B6E4F" : "#C0392B"}">${escapeHtml(formatIdr(params.summary.netProfit))}</div></div>
  </div>
  <h2>Rincian Pembukuan Usaha (${params.entries.length} transaksi)</h2>
  ${rows ? `<table><thead><tr><th>Tanggal</th><th>Pos</th><th>Keterangan</th><th>Kategori</th><th style="text-align:right">Nominal</th></tr></thead><tbody>${rows}</tbody></table>` : `<p style="font-size:12px;color:#5A6B66">Belum ada transaksi usaha.</p>`}
  <div class="footer">NUSARTA Mode Usaha UMKM &middot; https://nusarta.nusarta-official.workers.dev/</div>
</body>
</html>`;
}
