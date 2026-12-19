import type { Account, Budget, Category, Transaction } from "./finance-types";
import { formatDateId, formatIdr } from "./finance-api";
import { suggestCategory } from "./smart-categorizer";

export interface BudgetAlertItem {
  budgetId: string;
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  period: Budget["period"];
  limit: number;
  spent: number;
  percent: number;
  level: "warning" | "exceeded";
}

export interface MonthlyInsightSummary {
  currentMonthExpense: number;
  previousMonthExpense: number;
  deltaPercent: number | null;
  isSavingMore: boolean;
  topCategoryName: string | null;
  topCategoryAmount: number;
}

export interface ParsedReceiptOrNotif {
  kind: "income" | "expense";
  amount: number;
  title: string;
  institution: string;
  detectedBalance: number | null;
  suggestedCategoryId: string | null;
  rawPreview: string;
}

export type DebtKind = "receivable" | "payable";
export type DebtStatus = "open" | "settled";

export interface DebtRecord {
  id: string;
  kind: DebtKind;
  personName: string;
  amount: number;
  paidAmount: number;
  dueDate: string | null;
  note: string;
  status: DebtStatus;
  createdAt: string;
  settledAt?: string | null;
}

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurringBillRecord {
  id: string;
  title: string;
  kind: "income" | "expense";
  amount: number;
  frequency: RecurringFrequency;
  nextDueDate: string;
  accountId: string;
  categoryId: string | null;
  note: string;
  isActive: boolean;
  lastRecordedAt?: string | null;
}

function startOfBudgetPeriod(period: Budget["period"], now: Date): Date {
  if (period === "weekly") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (period === "yearly") {
    return new Date(now.getFullYear(), 0, 1);
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function computeBudgetAlerts(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  now = new Date(),
): BudgetAlertItem[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const alerts: BudgetAlertItem[] = [];

  for (const budget of budgets) {
    if (budget.amount <= 0) continue;
    const periodStart = startOfBudgetPeriod(budget.period, now).getTime();
    let spent = 0;
    for (const tx of transactions) {
      if (tx.kind !== "expense") continue;
      if (budget.category_id && tx.category_id !== budget.category_id) continue;
      const t = new Date(tx.occurred_at).getTime();
      if (Number.isFinite(t) && t >= periodStart) {
        spent += tx.amount;
      }
    }
    const percent = Math.round((spent / budget.amount) * 100);
    const thresholdPct =
      budget.alert_threshold > 0 && budget.alert_threshold <= 1
        ? Math.round(budget.alert_threshold * 100)
        : budget.alert_threshold > 1 && budget.alert_threshold <= 100
          ? Math.round(budget.alert_threshold)
          : 80;
    if (percent >= thresholdPct) {
      const cat = budget.category_id ? categoryMap.get(budget.category_id) : null;
      alerts.push({
        budgetId: budget.id,
        categoryId: budget.category_id,
        categoryName: cat?.name ?? "Semua Kategori",
        categoryColor: cat?.color ?? "#075C43",
        period: budget.period,
        limit: budget.amount,
        spent,
        percent,
        level: percent >= 100 ? "exceeded" : "warning",
      });
    }
  }

  return alerts.sort((a, b) => b.percent - a.percent);
}

export function computeMonthlyInsight(
  transactions: Transaction[],
  categories: Category[],
  now = new Date(),
): MonthlyInsightSummary {
  const curY = now.getFullYear();
  const curM = now.getMonth();
  const prevDate = new Date(curY, curM - 1, 1);
  const prevY = prevDate.getFullYear();
  const prevM = prevDate.getMonth();

  let currentMonthExpense = 0;
  let previousMonthExpense = 0;
  const catTotals = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.kind !== "expense") continue;
    const d = new Date(tx.occurred_at);
    if (Number.isNaN(d.getTime())) continue;
    if (d.getFullYear() === curY && d.getMonth() === curM) {
      currentMonthExpense += tx.amount;
      const key = tx.category_id ?? "uncategorized";
      catTotals.set(key, (catTotals.get(key) ?? 0) + tx.amount);
    } else if (d.getFullYear() === prevY && d.getMonth() === prevM) {
      previousMonthExpense += tx.amount;
    }
  }

  let deltaPercent: number | null = null;
  if (previousMonthExpense > 0) {
    deltaPercent = Math.round(
      ((currentMonthExpense - previousMonthExpense) / previousMonthExpense) * 100,
    );
  }

  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  let topCategoryName: string | null = null;
  let topCategoryAmount = 0;
  for (const [key, amount] of catTotals.entries()) {
    if (amount > topCategoryAmount) {
      topCategoryAmount = amount;
      topCategoryName = key === "uncategorized" ? "Lainnya" : (catMap.get(key) ?? "Lainnya");
    }
  }

  return {
    currentMonthExpense,
    previousMonthExpense,
    deltaPercent,
    isSavingMore: deltaPercent !== null && deltaPercent < 0,
    topCategoryName,
    topCategoryAmount,
  };
}

const OTP_GUARD_RE =
  /\b(otp|kode\s*(verifikasi|rahasia|keamanan|akses|autentikasi)|verification\s*code|jangan\s*berikan\s*kode)\b/i;

const INCOME_KEYWORDS_RE =
  /\b(masuk|diterima|terima\s*transfer|uang\s*masuk|top\s*up\s*berhasil|cashback|kredit|cr\b|pengembalian|refund|gaji|payroll)\b/i;

const INSTITUTION_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "BCA", re: /\b(bca|mybca|klikbca|flazz)\b/i },
  { name: "Mandiri", re: /\b(mandiri|livin)\b/i },
  { name: "BRI", re: /\b(bri|brimo)\b/i },
  { name: "BNI", re: /\b(bni|wondr)\b/i },
  { name: "BSI", re: /\b(bsi|byond)\b/i },
  { name: "SeaBank", re: /\b(seabank)\b/i },
  { name: "Bank Jago", re: /\b(bank\s*jago|jago)\b/i },
  { name: "GoPay", re: /\b(gopay|gojek|gofood)\b/i },
  { name: "DANA", re: /\b(dana)\b/i },
  { name: "OVO", re: /\b(ovo)\b/i },
  { name: "ShopeePay", re: /\b(shopeepay|shopee)\b/i },
  { name: "Indomaret", re: /\b(indomaret)\b/i },
  { name: "Alfamart", re: /\b(alfamart|alfamidi)\b/i },
  { name: "QRIS", re: /\b(qris)\b/i },
];

function parseIdrNumericToken(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return 0;
  // Handle Indonesian decimal comma (",00") or dot cents (".00")
  const withoutCents = cleaned.replace(/[,.]\d{2}$/, "");
  const digits = withoutCents.replace(/\D/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseReceiptOrNotificationText(
  rawText: string,
  categories: Category[],
): ParsedReceiptOrNotif | null {
  const normalized = rawText.replace(/\r/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized || OTP_GUARD_RE.test(normalized)) {
    return null;
  }

  // Extract ending balance if present ("Saldo akhir Rp 5.250.000" / "Sisa saldo: Rp120.000")
  let detectedBalance: number | null = null;
  const balanceMatch = normalized.match(
    /(?:saldo\s*(?:akhir|tersedia|sekarang)?|sisa\s*saldo)\s*[:=]?\s*(?:rp\.?|idr)\s*([0-9][0-9.,]*)/i,
  );
  if (balanceMatch?.[1]) {
    const bal = parseIdrNumericToken(balanceMatch[1]);
    if (bal >= 0) detectedBalance = bal;
  }

  // Strip the balance fragment before locating the transaction amount
  const textWithoutBalance = balanceMatch
    ? normalized.replace(balanceMatch[0], " ")
    : normalized;

  const amountCandidates: number[] = [];
  const rpRegex = /(?:rp\.?|idr|total|nominal|sebesar|bayar)\s*[:=]?\s*(?:rp\.?|idr)?\s*([0-9][0-9.,]{2,})/gi;
  let m: RegExpExecArray | null;
  while ((m = rpRegex.exec(textWithoutBalance)) !== null) {
    const val = parseIdrNumericToken(m[1]);
    if (val >= 500 && val <= 10_000_000_000) {
      amountCandidates.push(val);
    }
  }

  if (amountCandidates.length === 0) return null;

  // Prefer the first explicit transaction amount (or largest if it's a receipt with "Total")
  const totalExplicit = textWithoutBalance.match(
    /(?:grand\s*total|total\s*(?:bayar|belanja|pembayaran)?)\s*[:=]?\s*(?:rp\.?|idr)?\s*([0-9][0-9.,]{2,})/i,
  );
  const amount =
    totalExplicit?.[1] && parseIdrNumericToken(totalExplicit[1]) >= 500
      ? parseIdrNumericToken(totalExplicit[1])
      : amountCandidates[0];

  const kind: "income" | "expense" = INCOME_KEYWORDS_RE.test(normalized)
    ? "income"
    : "expense";

  let institution = "Bank / QRIS";
  for (const inst of INSTITUTION_PATTERNS) {
    if (inst.re.test(normalized)) {
      institution = inst.name;
      break;
    }
  }

  // Try extracting merchant ("di Kopi Kenangan", "ke Indomaret", "dari PT Maju")
  const merchantMatch = normalized.match(
    /(?:di|ke|dari|merchant|penerima|toko)\s+([A-Za-z0-9][A-Za-z0-9 .&'-]{2,36})/i,
  );
  const merchantName = merchantMatch?.[1]
    ?.replace(/\b(sebesar|senilai|rp|idr|berhasil|sukses|pada|tanggal)\b.*$/i, "")
    .trim();

  const title = merchantName
    ? `${kind === "income" ? "Terima dari" : "Bayar"} ${merchantName}`
    : `${kind === "income" ? "Pemasukan" : "Transaksi"} ${institution}`;

  const suggestedCategoryId =
    suggestCategory(`${title} ${institution} ${normalized}`, kind, categories)?.id ?? null;

  return {
    kind,
    amount,
    title: title.slice(0, 90),
    institution,
    detectedBalance,
    suggestedCategoryId,
    rawPreview: normalized.slice(0, 180),
  };
}

export function advanceScheduleDate(isoDate: string, frequency: RecurringFrequency): string {
  const base = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const next = new Date(base.getTime());
  if (frequency === "daily") next.setUTCDate(next.getUTCDate() + 1);
  else if (frequency === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  else if (frequency === "yearly") next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
}

export function getBillUrgency(
  dueDateIso: string,
  now = new Date(),
): "overdue" | "due_soon" | "scheduled" {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00`).getTime();
  if (Number.isNaN(due)) return "scheduled";
  const diffDays = Math.floor((due - todayStart) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) return "overdue";
  if (diffDays <= 3) return "due_soon";
  return "scheduled";
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildPrintableReportHtml(params: {
  userName: string;
  userEmail: string;
  periodLabel: string;
  totalIncome: number;
  totalExpense: number;
  net: number;
  savingsRate: number;
  breakdown: Array<{ name: string; color: string; amount: number }>;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
}): string {
  const accMap = new Map(params.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));
  const generatedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const breakdownRows = params.breakdown
    .map((item) => {
      const pct =
        params.totalExpense > 0
          ? Math.round((item.amount / params.totalExpense) * 100)
          : 0;
      return `<tr>
        <td>${escapeHtml(item.name)}</td>
        <td style="text-align:right;font-weight:600">${escapeHtml(formatIdr(item.amount))}</td>
        <td style="text-align:right">${pct}%</td>
      </tr>`;
    })
    .join("");

  const txRows = params.transactions
    .slice(0, 150)
    .map((tx) => {
      const sign = tx.kind === "income" ? "+" : tx.kind === "expense" ? "-" : "";
      const color =
        tx.kind === "income"
          ? "#0B6E4F"
          : tx.kind === "expense"
            ? "#C0392B"
            : "#475569";
      return `<tr>
        <td>${escapeHtml(formatDateId(tx.occurred_at))}</td>
        <td>${escapeHtml(tx.title || (tx.kind === "income" ? "Pemasukan" : tx.kind === "transfer" ? "Transfer" : "Pengeluaran"))}</td>
        <td>${escapeHtml(tx.category_id ? (catMap.get(tx.category_id) ?? "-") : "-")}</td>
        <td>${escapeHtml(accMap.get(tx.account_id) ?? "-")}</td>
        <td style="text-align:right;font-weight:700;color:${color}">${sign} ${escapeHtml(formatIdr(tx.amount))}</td>
      </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Keuangan NUSARTA — ${escapeHtml(params.periodLabel)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #10231D; margin: 0; padding: 28px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: center; background: #042A21; color: #fff; padding: 20px 24px; border-radius: 16px; border-bottom: 4px solid #D9A93B; }
    .brand { font-size: 22px; font-weight: 900; letter-spacing: 0.5px; }
    .brand span { color: #F1C75B; }
    .sub { font-size: 12px; color: #CFE0D7; margin-top: 3px; }
    .meta { text-align: right; font-size: 11px; color: #CFE0D7; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 20px; }
    .kpi { border: 1px solid #DCE6E0; border-radius: 12px; padding: 14px; background: #F9FBF9; }
    .kpi-label { font-size: 11px; color: #5A6B66; }
    .kpi-val { font-size: 17px; font-weight: 800; margin-top: 6px; }
    h2 { font-size: 15px; margin: 24px 0 10px; color: #042A21; border-bottom: 1px solid #DCE6E0; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #F1F6F3; color: #042A21; padding: 8px 10px; border-bottom: 1px solid #CBD8D1; }
    td { padding: 8px 10px; border-bottom: 1px solid #EEF2F0; }
    .footer { margin-top: 24px; font-size: 10px; color: #6B8177; text-align: center; }
    @media print { body { padding: 12px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">NUS<span>A</span>RT<span>A</span></div>
      <div class="sub">Laporan Keuangan Resmi &middot; Keuanganmu, Dalam Kendalimu.</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(params.userName)}</strong> (${escapeHtml(params.userEmail)})</div>
      <div>Periode: <strong>${escapeHtml(params.periodLabel)}</strong></div>
      <div>Dicetak: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Pemasukan</div><div class="kpi-val" style="color:#0B6E4F">${escapeHtml(formatIdr(params.totalIncome))}</div></div>
    <div class="kpi"><div class="kpi-label">Total Pengeluaran</div><div class="kpi-val" style="color:#C0392B">${escapeHtml(formatIdr(params.totalExpense))}</div></div>
    <div class="kpi"><div class="kpi-label">Arus Kas Bersih</div><div class="kpi-val" style="color:${params.net >= 0 ? "#0B6E4F" : "#C0392B"}">${escapeHtml(formatIdr(params.net))}</div></div>
    <div class="kpi"><div class="kpi-label">Rasio Tabungan</div><div class="kpi-val">${params.savingsRate}%</div></div>
  </div>

  <h2>Komposisi Pengeluaran per Kategori</h2>
  ${
    breakdownRows
      ? `<table><thead><tr><th>Kategori</th><th style="text-align:right">Nominal</th><th style="text-align:right">Porsi</th></tr></thead><tbody>${breakdownRows}</tbody></table>`
      : `<p style="font-size:12px;color:#5A6B66">Belum ada pengeluaran pada periode ini.</p>`
  }

  <h2>Rincian Transaksi (${params.transactions.length} catatan)</h2>
  ${
    txRows
      ? `<table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Akun</th><th style="text-align:right">Jumlah</th></tr></thead><tbody>${txRows}</tbody></table>`
      : `<p style="font-size:12px;color:#5A6B66">Belum ada transaksi pada periode ini.</p>`
  }

  <div class="footer">Dokumen ini dibuat otomatis dari NUSARTA Web-APK &middot; https://nusarta.nusarta-official.workers.dev/</div>
</body>
</html>`;
}
