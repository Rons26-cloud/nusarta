/**
 * Pure domain helpers for NUSARTA engagement & automation features:
 * - Due recurring transaction detection & scheduling
 * - Interactive Saving Challenges (30-Day, 12-Week, 52-Week, Custom)
 * - Monthly Recap share text & metrics
 */

import type { RecurringBillRecord } from "./smart-features";

export interface SavingChallengeItem {
  id: string;
  title: string;
  preset: "30day" | "12week" | "52week" | "custom";
  linkedGoalId: string | null;
  steps: Array<{
    index: number;
    amount: number;
    completedAt: string | null;
  }>;
  createdAt: string;
}

export interface SavingChallengeStats {
  completedCount: number;
  totalCount: number;
  savedAmount: number;
  targetAmount: number;
  percent: number;
  streak: number;
}

export function getDueRecurringBills(
  bills: RecurringBillRecord[],
  now = new Date(),
): RecurringBillRecord[] {
  const todayIso = now.toISOString().slice(0, 10);
  return bills
    .filter((b) => b.isActive && b.nextDueDate && b.nextDueDate.slice(0, 10) <= todayIso)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

export function createSavingChallenge(input: {
  title: string;
  preset: SavingChallengeItem["preset"];
  stepCount: number;
  amountPerStep: number;
  progressive?: boolean;
  linkedGoalId?: string | null;
}): SavingChallengeItem {
  const count = Math.max(4, Math.min(60, Math.round(input.stepCount)));
  const baseAmt = Math.max(1_000, Math.round(input.amountPerStep));
  const steps = Array.from({ length: count }, (_, idx) => ({
    index: idx + 1,
    amount: input.progressive ? baseAmt * (idx + 1) : baseAmt,
    completedAt: null,
  }));

  return {
    id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim() || "Tantangan Menabung",
    preset: input.preset,
    linkedGoalId: input.linkedGoalId ?? null,
    steps,
    createdAt: new Date().toISOString(),
  };
}

export function toggleChallengeStep(
  challenge: SavingChallengeItem,
  stepIndex: number,
  nowIso = new Date().toISOString(),
): { updated: SavingChallengeItem; deltaAmount: number } {
  let deltaAmount = 0;
  const steps = challenge.steps.map((s) => {
    if (s.index !== stepIndex) return s;
    if (s.completedAt) {
      deltaAmount = -s.amount;
      return { ...s, completedAt: null };
    }
    deltaAmount = s.amount;
    return { ...s, completedAt: nowIso };
  });
  return { updated: { ...challenge, steps }, deltaAmount };
}

export function computeChallengeStats(challenge: SavingChallengeItem): SavingChallengeStats {
  const totalCount = challenge.steps.length;
  let completedCount = 0;
  let savedAmount = 0;
  let targetAmount = 0;
  let streak = 0;
  let currentRun = 0;

  for (const s of challenge.steps) {
    targetAmount += s.amount;
    if (s.completedAt) {
      completedCount += 1;
      savedAmount += s.amount;
      currentRun += 1;
      if (currentRun > streak) streak = currentRun;
    } else {
      currentRun = 0;
    }
  }

  const percent = targetAmount > 0 ? Math.min(100, Math.round((savedAmount / targetAmount) * 100)) : 0;
  return { completedCount, totalCount, savedAmount, targetAmount, percent, streak };
}

export function buildMonthlyRecapWhatsappText(params: {
  monthLabel: string;
  healthScore: number;
  healthGrade: string;
  savingsRate: number;
  incomeFormatted: string;
  expenseFormatted: string;
  netFormatted: string;
  topCategoryName: string | null;
  hideAmounts: boolean;
}): string {
  const lines = [
    `📊 *Rekap Keuangan NUSARTA — ${params.monthLabel}*`,
    `• Skor Kesehatan: *${params.healthScore}/100* (${params.healthGrade})`,
    `• Rasio Tabungan: *${params.savingsRate}%*`,
  ];
  if (!params.hideAmounts) {
    lines.push(
      `• Pemasukan: ${params.incomeFormatted}`,
      `• Pengeluaran: ${params.expenseFormatted}`,
      `• Arus Kas Bersih: *${params.netFormatted}*`,
    );
  }
  if (params.topCategoryName) {
    lines.push(`• Pos Terbesar: ${params.topCategoryName}`);
  }
  lines.push("", "Dikelola dengan NUSARTA — Keuanganmu, Dalam Kendalimu.");
  return lines.join("\n");
}
