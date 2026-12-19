import type { Budget, Category, Transaction } from "./finance-types";

export interface FinancialHealthResult {
  score: number;
  grade: "Sangat Sehat" | "Sehat" | "Perlu Perhatian" | "Waspada";
  savingsRate: number;
  tips: string[];
}

export interface MonthEndForecast {
  dailyAverageExpense: number;
  daysElapsed: number;
  daysRemaining: number;
  projectedRemainingExpense: number;
  projectedEndBalance: number;
  isDeficitRisk: boolean;
}

export interface DetectedSubscription {
  key: string;
  name: string;
  monthlyAmount: number;
  annualAmount: number;
  occurrences: number;
  lastDate: string;
}

export interface DuplicatePair {
  original: Transaction;
  duplicate: Transaction;
}

export interface MonthComparisonItem {
  categoryId: string;
  categoryName: string;
  color: string;
  thisMonth: number;
  lastMonth: number;
  delta: number;
  deltaPercent: number | null;
}

export function extractTagsFromText(text: string | null | undefined): string[] {
  if (!text) return [];
  const matches = text.match(/#[A-Za-z0-9_\u00C0-\u024F]{2,28}/g);
  if (!matches) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(raw);
    }
  }
  return out;
}

export function extractTransactionTags(tx: Pick<Transaction, "title" | "note">): string[] {
  return extractTagsFromText(`${tx.title ?? ""} ${tx.note ?? ""}`);
}

export function computeFinancialHealthScore(params: {
  monthIncome: number;
  monthExpense: number;
  totalLiquidBalance: number;
  budgets: Budget[];
  transactions: Transaction[];
  pinConfigured: boolean;
}): FinancialHealthResult {
  const { monthIncome, monthExpense, totalLiquidBalance, budgets, transactions, pinConfigured } =
    params;

  const net = monthIncome - monthExpense;
  const savingsRate =
    monthIncome > 0 ? Math.max(-100, Math.round((net / monthIncome) * 100)) : 0;

  // 1. Savings rate score (max 35)
  let savingsScore = 0;
  if (monthIncome > 0) {
    if (savingsRate >= 20) savingsScore = 35;
    else if (savingsRate >= 10) savingsScore = 25;
    else if (savingsRate > 0) savingsScore = 15;
    else savingsScore = 5;
  } else if (totalLiquidBalance > 0) {
    savingsScore = 18;
  }

  // 2. Budget discipline score (max 25)
  let budgetScore = 15;
  if (budgets.length > 0) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    let healthyBudgets = 0;
    for (const b of budgets) {
      const spent = transactions
        .filter(
          (t) =>
            t.kind === "expense" &&
            new Date(t.occurred_at).getTime() >= monthStart &&
            (!b.category_id || t.category_id === b.category_id),
        )
        .reduce((s, t) => s + t.amount, 0);
      if (b.amount > 0 && spent <= b.amount) healthyBudgets += 1;
    }
    budgetScore = Math.round((healthyBudgets / budgets.length) * 25);
  }

  // 3. Emergency liquidity coverage (max 25)
  let liquidityScore = 0;
  if (monthExpense > 0) {
    const monthsCovered = totalLiquidBalance / monthExpense;
    if (monthsCovered >= 3) liquidityScore = 25;
    else if (monthsCovered >= 1) liquidityScore = 16;
    else if (totalLiquidBalance > 0) liquidityScore = 8;
  } else if (totalLiquidBalance > 0) {
    liquidityScore = 20;
  }

  // 4. Security & habit score (max 15)
  const habitScore = (pinConfigured ? 8 : 0) + (transactions.length > 0 ? 7 : 0);

  const score = Math.max(0, Math.min(100, savingsScore + budgetScore + liquidityScore + habitScore));
  const grade: FinancialHealthResult["grade"] =
    score >= 80
      ? "Sangat Sehat"
      : score >= 60
        ? "Sehat"
        : score >= 40
          ? "Perlu Perhatian"
          : "Waspada";

  const tips: string[] = [];
  if (monthIncome > 0 && savingsRate < 20) {
    tips.push("Targetkan rasio tabungan minimal 20% dari pemasukan bulanan.");
  }
  if (budgets.length === 0) {
    tips.push("Buat budget bulanan agar pengeluaran lebih terkontrol.");
  } else if (budgetScore < 25) {
    tips.push("Beberapa kategori sudah melewati batas budget bulan ini.");
  }
  if (monthExpense > 0 && totalLiquidBalance < monthExpense * 3) {
    tips.push("Tingkatkan dana darurat hingga minimal 3x pengeluaran bulanan.");
  }
  if (!pinConfigured) {
    tips.push("Aktifkan PIN 6 digit untuk perlindungan tambahan.");
  }
  if (tips.length === 0) {
    tips.push("Kondisi keuanganmu sudah terjaga dengan sangat baik bulan ini.");
  }

  return { score, grade, savingsRate: Math.max(0, savingsRate), tips: tips.slice(0, 2) };
}

export function computeMonthEndForecast(
  transactions: Transaction[],
  currentTotalBalance: number,
  now = new Date(),
): MonthEndForecast {
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysElapsed = Math.max(1, now.getDate());
  const daysRemaining = Math.max(0, daysInMonth - daysElapsed);

  let monthExpense = 0;
  for (const tx of transactions) {
    if (tx.kind !== "expense") continue;
    const d = new Date(tx.occurred_at);
    if (Number.isNaN(d.getTime())) continue;
    if (d.getFullYear() === year && d.getMonth() === month) {
      monthExpense += tx.amount;
    }
  }

  const dailyAverageExpense = Math.round(monthExpense / daysElapsed);
  const projectedRemainingExpense = dailyAverageExpense * daysRemaining;
  const projectedEndBalance = currentTotalBalance - projectedRemainingExpense;

  return {
    dailyAverageExpense,
    daysElapsed,
    daysRemaining,
    projectedRemainingExpense,
    projectedEndBalance,
    isDeficitRisk: projectedEndBalance < 0,
  };
}

const SUBSCRIPTION_KEYWORDS =
  /\b(netflix|spotify|youtube|icloud|google one|chatgpt|openai|disney|vidio|canva|gym|fitness|wifi|wi-fi|indihome|biznet|firstmedia|pln|bpjs|prime video|apple music|adobe|microsoft 365|dropbox|langganan|subscription)\b/i;

export function detectSubscriptions(transactions: Transaction[]): DetectedSubscription[] {
  const groups = new Map<
    string,
    { name: string; amounts: number[]; months: Set<string>; lastDate: string; keywordHit: boolean }
  >();

  for (const tx of transactions) {
    if (tx.kind !== "expense" || tx.amount <= 0) continue;
    const label = (tx.title || tx.note || "").trim();
    if (!label) continue;
    const d = new Date(tx.occurred_at);
    if (Number.isNaN(d.getTime())) continue;

    const normKey = label
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 32);
    if (!normKey) continue;

    const monthKey = `${d.getFullYear()}-${d.getMonth() + 1}`;
    const existing = groups.get(normKey);
    const keywordHit = SUBSCRIPTION_KEYWORDS.test(label);
    if (existing) {
      existing.amounts.push(tx.amount);
      existing.months.add(monthKey);
      if (tx.occurred_at > existing.lastDate) existing.lastDate = tx.occurred_at;
      if (keywordHit) existing.keywordHit = true;
    } else {
      groups.set(normKey, {
        name: label,
        amounts: [tx.amount],
        months: new Set([monthKey]),
        lastDate: tx.occurred_at,
        keywordHit,
      });
    }
  }

  const detected: DetectedSubscription[] = [];
  for (const [key, g] of groups.entries()) {
    const isRecurringMultiMonth = g.months.size >= 2;
    if (!g.keywordHit && !isRecurringMultiMonth) continue;
    const avg = Math.round(g.amounts.reduce((s, v) => s + v, 0) / g.amounts.length);
    detected.push({
      key,
      name: g.name,
      monthlyAmount: avg,
      annualAmount: avg * 12,
      occurrences: g.amounts.length,
      lastDate: g.lastDate,
    });
  }

  return detected.sort((a, b) => b.monthlyAmount - a.monthlyAmount);
}

export function detectDuplicateTransactions(transactions: Transaction[]): DuplicatePair[] {
  const seen = new Map<string, Transaction>();
  const duplicates: DuplicatePair[] = [];

  for (const tx of transactions) {
    if (tx.kind === "transfer") continue;
    const day = (tx.occurred_at || "").slice(0, 10);
    const titleKey = (tx.title || "").trim().toLowerCase();
    const signature = `${tx.account_id}|${tx.kind}|${tx.amount}|${day}|${titleKey}`;
    const first = seen.get(signature);
    if (first) {
      duplicates.push({ original: first, duplicate: tx });
    } else {
      seen.set(signature, tx);
    }
  }

  return duplicates;
}

export function computeMonthOverMonthCategories(
  transactions: Transaction[],
  categories: Category[],
  now = new Date(),
): MonthComparisonItem[] {
  const curY = now.getFullYear();
  const curM = now.getMonth();
  const prevDate = new Date(curY, curM - 1, 1);
  const prevY = prevDate.getFullYear();
  const prevM = prevDate.getMonth();

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { thisMonth: number; lastMonth: number }>();

  for (const tx of transactions) {
    if (tx.kind !== "expense") continue;
    const d = new Date(tx.occurred_at);
    if (Number.isNaN(d.getTime())) continue;
    const cid = tx.category_id ?? "uncategorized";
    const entry = totals.get(cid) ?? { thisMonth: 0, lastMonth: 0 };
    if (d.getFullYear() === curY && d.getMonth() === curM) {
      entry.thisMonth += tx.amount;
      totals.set(cid, entry);
    } else if (d.getFullYear() === prevY && d.getMonth() === prevM) {
      entry.lastMonth += tx.amount;
      totals.set(cid, entry);
    }
  }

  const items: MonthComparisonItem[] = [];
  for (const [cid, val] of totals.entries()) {
    const cat = catMap.get(cid);
    const delta = val.thisMonth - val.lastMonth;
    const deltaPercent =
      val.lastMonth > 0 ? Math.round((delta / val.lastMonth) * 100) : null;
    items.push({
      categoryId: cid,
      categoryName: cat?.name ?? "Lainnya",
      color: cat?.color ?? "#075C43",
      thisMonth: val.thisMonth,
      lastMonth: val.lastMonth,
      delta,
      deltaPercent,
    });
  }

  return items.sort((a, b) => b.thisMonth - a.thisMonth);
}
